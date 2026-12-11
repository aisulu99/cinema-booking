import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import routes from "./routes/index.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public"))); // фронтенд (стили и снег не изменены)

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", message: "CINEMA server is running" });
});
app.use("/api", routes);

app.use("/api", notFound);
app.use(errorHandler);
