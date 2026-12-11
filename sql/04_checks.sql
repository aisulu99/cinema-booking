-- Проверочные запросы (показать на защите)

-- 1. Таблицы созданы
\dt

-- 2. Связанная выборка: сеансы с фильмом и залом (JOIN = Prisma include)
SELECT s."id", m."title", h."name" AS hall, s."startsAt", s."price"
FROM "Session" s
JOIN "Movie" m ON m."id" = s."movieId"
JOIN "Hall"  h ON h."id" = s."hallId"
ORDER BY s."startsAt";

-- 3. Свободные места на сеанс №1
SELECT n AS free_seat
FROM generate_series(1, (SELECT h."seatsCount" FROM "Session" s JOIN "Hall" h ON h."id" = s."hallId" WHERE s."id" = 1)) AS n
WHERE n NOT IN (SELECT "seatNumber" FROM "Booking" WHERE "sessionId" = 1);

-- 4. Бронирования пользователей
SELECT b."id", u."email", m."title", s."startsAt", b."seatNumber"
FROM "Booking" b
JOIN "User" u    ON u."id" = b."userId"
JOIN "Session" s ON s."id" = b."sessionId"
JOIN "Movie" m   ON m."id" = s."movieId"
ORDER BY b."id";

-- 5. Хеш пароля — это Argon2id, а не открытый пароль
SELECT "email", "role", left("passwordHash", 12) AS hash_prefix FROM "User";

-- 6. Двойная бронь невозможна (ожидается ошибка unique violation):
-- INSERT INTO "Booking" ("seatNumber","userId","sessionId") VALUES (5,1,1), (5,1,1);

-- 7. Назначить роль admin вручную (единственный способ — только через БД/seed):
-- UPDATE "User" SET "role" = 'admin' WHERE "email" = 'user@cinema.local';
