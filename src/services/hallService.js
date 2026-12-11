import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/httpError.js";

export const listHalls = () => prisma.hall.findMany({ orderBy: { id: "asc" } });

export async function getHall(id) {
  const hall = await prisma.hall.findUnique({ where: { id } });
  if (!hall) throw new HttpError(404, "Зал не найден");
  return hall;
}

export const createHall = (data) => prisma.hall.create({ data });

export async function updateHall(id, data) {
  await getHall(id);
  return prisma.hall.update({ where: { id }, data });
}

export async function deleteHall(id) {
  await getHall(id);
  const used = await prisma.session.count({ where: { hallId: id } });
  if (used > 0) throw new HttpError(409, "Нельзя удалить зал: в нём есть сеансы");
  await prisma.hall.delete({ where: { id } });
}
