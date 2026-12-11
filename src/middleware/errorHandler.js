import { Prisma } from "@prisma/client";
import { HttpError } from "../utils/httpError.js";

export function notFound(_req, _res, next) {
  next(new HttpError(404, "Маршрут не найден"));
}

// Централизованная обработка ошибок: 400, 401, 403, 404, 409, 500
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details && { details: err.details }) });
  }
  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({ error: "Некорректный JSON в теле запроса" });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return res.status(409).json({ error: "Запись с такими данными уже существует" });
    if (err.code === "P2025") return res.status(404).json({ error: "Запись не найдена" });
    if (err.code === "P2003") return res.status(409).json({ error: "Операция нарушает связи между данными" });
  }
  console.error(err);
  res.status(500).json({ error: "Внутренняя ошибка сервера" });
}
