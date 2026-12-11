-- Добавляет колонку posterUrl (то же делает `npx prisma migrate deploy`).
-- Нужна только если схема создана вручную из sql/02_schema.sql ДО этой версии.
-- AlterTable
ALTER TABLE "Movie" ADD COLUMN "posterUrl" TEXT;

-- Постеры для уже созданных демо-фильмов
UPDATE "Movie" SET "posterUrl" = '/posters/last-snow.svg'          WHERE "title" = 'Последний снег';
UPDATE "Movie" SET "posterUrl" = '/posters/north-star.svg'         WHERE "title" = 'Полярная звезда';
UPDATE "Movie" SET "posterUrl" = '/posters/one-more-christmas.svg' WHERE "title" = 'Ещё одно Рождество';
