import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/httpError.js";

const withSession = {
  session: { include: { movie: { select: { id: true, title: true } }, hall: { select: { id: true, name: true } } } },
};

// userId берётся ТОЛЬКО из подтверждённого токена (req.user.id), а не из тела запроса
export async function createBooking(userId, { sessionId, seats }) {
  const session = await prisma.session.findUnique({ where: { id: sessionId }, include: { hall: true } });
  if (!session) throw new HttpError(404, "Сеанс не найден");
  if (session.startsAt < new Date()) throw new HttpError(409, "Сеанс уже начался");

  const unique = [...new Set(seats)];
  if (unique.some((n) => n > session.hall.seatsCount)) {
    throw new HttpError(400, `В зале «${session.hall.name}» только ${session.hall.seatsCount} мест`);
  }

  // Уникальный индекс (sessionId, seatNumber) гарантирует отсутствие двойной брони;
  // при гонке запросов БД вернёт P2002, который errorHandler превратит в 409.
  const taken = await prisma.booking.findMany({
    where: { sessionId, seatNumber: { in: unique } },
    select: { seatNumber: true },
  });
  if (taken.length) {
    throw new HttpError(409, `Места уже заняты: ${taken.map((t) => t.seatNumber).join(", ")}`);
  }

  await prisma.booking.createMany({
    data: unique.map((seatNumber) => ({ seatNumber, sessionId, userId })),
  });
  return prisma.booking.findMany({
    where: { userId, sessionId, seatNumber: { in: unique } },
    orderBy: { seatNumber: "asc" },
    include: withSession,
  });
}

export const listBookings = (user) =>
  prisma.booking.findMany({
    where: user.role === "admin" ? undefined : { userId: user.id },
    orderBy: { id: "asc" },
    include: withSession,
  });

async function getOwned(id, user) {
  const booking = await prisma.booking.findUnique({ where: { id }, include: withSession });
  if (!booking) throw new HttpError(404, "Бронирование не найдено");
  if (user.role !== "admin" && booking.userId !== user.id) {
    throw new HttpError(403, "Это бронирование принадлежит другому пользователю");
  }
  return booking;
}

export const getBooking = getOwned;

export async function deleteBooking(id, user) {
  await getOwned(id, user);
  await prisma.booking.delete({ where: { id } });
}
