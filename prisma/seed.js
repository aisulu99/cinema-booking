import "dotenv/config";
import argon2 from "argon2";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || "admin@cinema.local";
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin12345";

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      name: "Администратор",
      role: "admin",
      passwordHash: await argon2.hash(adminPassword, { type: argon2.argon2id }),
    },
  });

  await prisma.user.upsert({
    where: { email: "user@cinema.local" },
    update: {},
    create: {
      email: "user@cinema.local",
      name: "Тестовый пользователь",
      role: "user",
      passwordHash: await argon2.hash("User12345", { type: argon2.argon2id }),
    },
  });

  const hall = await prisma.hall.upsert({
    where: { name: "Зал 1" },
    update: {},
    create: { name: "Зал 1", seatsCount: 56 },
  });

  if ((await prisma.movie.count()) === 0) {
    const movies = await Promise.all([
      prisma.movie.create({ data: { title: "Последний снег", genre: "Драма", durationMinutes: 118, rating: 8.4, posterUrl: "/posters/last-snow.svg" } }),
      prisma.movie.create({ data: { title: "Полярная звезда", genre: "Приключения", durationMinutes: 106, rating: 9.1, posterUrl: "/posters/north-star.svg" } }),
      prisma.movie.create({ data: { title: "Ещё одно Рождество", genre: "Комедия", durationMinutes: 92, rating: 7.9, posterUrl: "/posters/one-more-christmas.svg" } }),
    ]);
    const base = new Date();
    base.setDate(base.getDate() + 1);
    base.setHours(0, 0, 0, 0);
    const times = [[18, 30], [20, 45], [22, 10]];
    for (const movie of movies) {
      for (const [h, m] of times) {
        const startsAt = new Date(base);
        startsAt.setHours(h, m);
        await prisma.session.create({ data: { startsAt, price: 2500, movieId: movie.id, hallId: hall.id } });
      }
    }
  }
  console.log("Seed выполнен.");
}

main().finally(() => prisma.$disconnect());
