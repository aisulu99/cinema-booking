import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/httpError.js";

export const listSessions = ({ movieId }) =>
  prisma.session.findMany({
    where: movieId ? { movieId } : undefined,
    orderBy: { startsAt: "asc" },
    include: { movie: { select: { id: true, title: true } }, hall: true },
  });

// Сеанс + список занятых мест (для схемы зала). Чужие userId не раскрываются.
export async function getSession(id) {
  const session = await prisma.session.findUnique({
    where: { id },
    include: { movie: true, hall: true, bookings: { select: { seatNumber: true } } },
  });
  if (!session) throw new HttpError(404, "Сеанс не найден");
  const { bookings, ...rest } = session;
  return { ...rest, takenSeats: bookings.map((b) => b.seatNumber).sort((a, b) => a - b) };
}

async function assertRefs({ movieId, hallId }) {
  if (movieId !== undefined && !(await prisma.movie.findUnique({ where: { id: movieId } }))) {
    throw new HttpError(404, "Фильм не найден");
  }
  if (hallId !== undefined && !(await prisma.hall.findUnique({ where: { id: hallId } }))) {
    throw new HttpError(404, "Зал не найден");
  }
}

export async function createSession(data) {
  await assertRefs(data);
  return prisma.session.create({ data, include: { movie: true, hall: true } });
}

export async function updateSession(id, data) {
  await getSession(id);
  await assertRefs(data);
  return prisma.session.update({ where: { id }, data, include: { movie: true, hall: true } });
}

export async function deleteSession(id) {
  await getSession(id);
  await prisma.session.delete({ where: { id } });
}
