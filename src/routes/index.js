import { Router } from "express";
import * as auth from "../controllers/authController.js";
import * as movies from "../controllers/movieController.js";
import * as halls from "../controllers/hallController.js";
import * as sessions from "../controllers/sessionController.js";
import * as bookings from "../controllers/bookingController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import * as v from "../utils/schemas.js";

const router = Router();
const admin = [requireAuth, requireRole("admin")];
const id = validate(v.idParam, "params");

// --- Аутентификация (guest) ---
router.post("/auth/register", validate(v.registerSchema), auth.register);
router.post("/auth/login", validate(v.loginSchema), auth.login);
router.get("/auth/me", requireAuth, auth.me);

// --- Фильмы: чтение — все, изменение — admin ---
router.get("/movies", validate(v.movieQuery, "query"), movies.list);
router.get("/movies/:id", id, movies.get);
router.post("/movies", ...admin, validate(v.movieCreate), movies.create);
router.patch("/movies/:id", ...admin, id, validate(v.movieUpdate), movies.update);
router.delete("/movies/:id", ...admin, id, movies.remove);

// --- Залы ---
router.get("/halls", halls.list);
router.get("/halls/:id", id, halls.get);
router.post("/halls", ...admin, validate(v.hallCreate), halls.create);
router.patch("/halls/:id", ...admin, id, validate(v.hallUpdate), halls.update);
router.delete("/halls/:id", ...admin, id, halls.remove);

// --- Сеансы ---
router.get("/sessions", validate(v.sessionQuery, "query"), sessions.list);
router.get("/sessions/:id", id, sessions.get);
router.post("/sessions", ...admin, validate(v.sessionCreate), sessions.create);
router.patch("/sessions/:id", ...admin, id, validate(v.sessionUpdate), sessions.update);
router.delete("/sessions/:id", ...admin, id, sessions.remove);

// --- Бронирования: user/admin ---
router.post("/bookings", requireAuth, validate(v.bookingCreate), bookings.create);
router.get("/bookings", requireAuth, bookings.list);
router.get("/bookings/:id", requireAuth, id, bookings.get);
router.delete("/bookings/:id", requireAuth, id, bookings.remove);

export default router;
