-- Добавляет сеансы на ближайшие 7 дней для всех фильмов (если старые сеансы прошли).
-- Запуск: psql -U cinema_user -d cinema_booking -f sql/06_add_sessions.sql
INSERT INTO "Session" ("startsAt", "price", "movieId", "hallId")
SELECT (CURRENT_DATE + d.day) + t.slot, 2500, m."id", (SELECT MIN("id") FROM "Hall")
FROM "Movie" m
CROSS JOIN generate_series(0, 6) AS d(day)
CROSS JOIN (VALUES (TIME '18:30'), (TIME '20:45'), (TIME '22:10')) AS t(slot)
WHERE (CURRENT_DATE + d.day) + t.slot > now();
