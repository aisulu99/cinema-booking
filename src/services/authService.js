import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { config } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/httpError.js";

const publicUser = { id: true, email: true, name: true, role: true, createdAt: true }; // без passwordHash

export async function register({ email, name, password }) {
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) throw new HttpError(409, "Пользователь с таким email уже зарегистрирован");
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  // Публичная регистрация ВСЕГДА создаёт роль user
  return prisma.user.create({ data: { email, name, passwordHash, role: "user" }, select: publicUser });
}

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = user ? await argon2.verify(user.passwordHash, password) : false;
  if (!ok) throw new HttpError(401, "Неверный email или пароль");
  const accessToken = jwt.sign({ role: user.role }, config.jwtSecret, {
    subject: String(user.id),
    expiresIn: config.jwtExpiresIn,
  });
  return {
    accessToken,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  };
}
