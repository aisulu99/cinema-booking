-- Демо-данные БЕЗ пользователей (пароли хешируются Argon2 в Node, поэтому users создаёт `npm run db:seed`).
INSERT INTO "Hall" ("name", "seatsCount") VALUES ('Зал 1', 56);

INSERT INTO "Movie" ("title", "genre", "durationMinutes", "rating", "posterUrl") VALUES
  ('Последний снег',     'Драма',        118, 8.4, '/posters/last-snow.svg'),
  ('Полярная звезда',    'Приключения',  106, 9.1, '/posters/north-star.svg'),
  ('Ещё одно Рождество', 'Комедия',       92, 7.9, '/posters/one-more-christmas.svg');

INSERT INTO "Session" ("startsAt", "price", "movieId", "hallId")
SELECT (CURRENT_DATE + 1) + t.slot, 2500, m."id", (SELECT "id" FROM "Hall" WHERE "name" = 'Зал 1')
FROM "Movie" m
CROSS JOIN (VALUES (TIME '18:30'), (TIME '20:45'), (TIME '22:10')) AS t(slot);
