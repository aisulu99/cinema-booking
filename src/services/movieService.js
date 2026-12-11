import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/httpError.js";

export const listMovies = ({ genre }) =>
  prisma.movie.findMany({ where: genre ? { genre } : undefined, orderBy: { id: "asc" } });

// Связанный запрос: фильм + его сеансы + зал каждого сеанса (include)
export async function getMovie(id) {
  const movie = await prisma.movie.findUnique({
    where: { id },
    include: { sessions: { orderBy: { startsAt: "asc" }, include: { hall: true } } },
  });
  if (!movie) throw new HttpError(404, "Фильм не найден");
  return movie;
}

export const createMovie = (data) => prisma.movie.create({ data });

export async function updateMovie(id, data) {
  await getMovie(id);
  return prisma.movie.update({ where: { id }, data });
}

export async function deleteMovie(id) {
  await getMovie(id);
  await prisma.movie.delete({ where: { id } });
}
