import { Router } from "express";
import { getLatestVideo } from "../controllers/youtubeController";

const router = Router();

// GET /api/youtube/latest
router.get("/latest", getLatestVideo);

export default router;
