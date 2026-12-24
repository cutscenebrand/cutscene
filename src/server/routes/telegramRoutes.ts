import { Router } from "express";
import { 
  getTelegramOrders, 
  updateTelegramOrderStatus, 
  updateTelegramOrderDeposit 
} from "../controllers/telegramOrdersController";
import { verifyTicket } from "../middleware/authMiddleware";
import { isAdmin } from "../middleware/adminMiddleware";

const router = Router();

// Require admin authentication for all telegram order endpoints
router.use(verifyTicket, isAdmin);

// GET /api/telegram/orders
router.get("/orders", getTelegramOrders);

// PUT /api/telegram/orders/:id/status
router.put("/orders/:id/status", updateTelegramOrderStatus);

// PUT /api/telegram/orders/:id/deposit
router.put("/orders/:id/deposit", updateTelegramOrderDeposit);

export default router;
