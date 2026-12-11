import { HttpError } from "../utils/httpError.js";

// Проверяет req.body / req.query / req.params по zod-схеме и подменяет их очищенными данными.
export const validate = (schema, source = "body") => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    throw new HttpError(400, "Ошибка валидации", details);
  }
  Object.defineProperty(req, source, { value: result.data, writable: true, configurable: true });
  next();
};
