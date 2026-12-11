import { z } from "zod";

export const idParam = z.object({ id: z.coerce.number().int().positive("id должен быть положительным целым") });

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email("Некорректный email"),
  name: z.string().trim().min(2, "Имя не короче 2 символов").max(80),
  password: z.string().min(8, "Пароль не короче 8 символов").max(128),
}).strict(); // поле role в регистрации запрещено

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Некорректный email"),
  password: z.string().min(1, "Пароль обязателен"),
}).strict();

const movieFields = {
  title: z.string().trim().min(1).max(150),
  genre: z.string().trim().min(1).max(60),
  description: z.string().trim().max(2000).nullable(),
  durationMinutes: z.number().int().min(1).max(600),
  rating: z.number().min(0).max(10).nullable(),
  posterUrl: z.string().trim().max(500).refine((v) => /^https?:\/\//.test(v) || v.startsWith("/"), "posterUrl — ссылка http(s):// или путь вида /posters/x.svg").nullable(),
};
export const movieCreate = z.object({ ...movieFields, description: movieFields.description.optional(), rating: movieFields.rating.optional(), posterUrl: movieFields.posterUrl.optional() }).strict();
export const movieUpdate = z.object(movieFields).partial().strict().refine((o) => Object.keys(o).length > 0, "Передайте хотя бы одно поле");
export const movieQuery = z.object({ genre: z.string().trim().min(1).optional() });

const hallFields = {
  name: z.string().trim().min(1).max(60),
  seatsCount: z.number().int().min(1).max(500),
};
export const hallCreate = z.object(hallFields).strict();
export const hallUpdate = z.object(hallFields).partial().strict().refine((o) => Object.keys(o).length > 0, "Передайте хотя бы одно поле");

const sessionFields = {
  startsAt: z.coerce.date({ invalid_type_error: "startsAt — дата в формате ISO 8601" }),
  price: z.number().int().min(0),
  movieId: z.number().int().positive(),
  hallId: z.number().int().positive(),
};
export const sessionCreate = z.object(sessionFields).strict();
export const sessionUpdate = z.object(sessionFields).partial().strict().refine((o) => Object.keys(o).length > 0, "Передайте хотя бы одно поле");
export const sessionQuery = z.object({ movieId: z.coerce.number().int().positive().optional() });

export const bookingCreate = z.object({
  sessionId: z.number().int().positive(),
  seats: z.array(z.number().int().positive()).min(1, "Выберите хотя бы одно место").max(10, "Не более 10 мест за раз"),
}).strict(); // userId из клиента не принимается
