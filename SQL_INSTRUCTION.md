# Пошаговая инструкция: что сделать на SQL (PostgreSQL)

Нужен установленный PostgreSQL 14+ (в Windows — вместе с pgAdmin/psql). Команды ниже — для терминала; в pgAdmin то же самое выполняется через Query Tool.

## Шаг 1. Проверьте, что PostgreSQL запущен
```bash
psql -U postgres -c "SELECT version();"
```
Попросит пароль, заданный при установке. Если «psql не найден» — добавьте папку `bin` PostgreSQL в PATH.

## Шаг 2. Создайте пользователя и базу
Файл `sql/01_create_database.sql`:
```bash
psql -U postgres -f sql/01_create_database.sql
```
Он выполняет:
```sql
CREATE USER cinema_user WITH PASSWORD 'cinema_password';
CREATE DATABASE cinema_booking OWNER cinema_user ENCODING 'UTF8';
GRANT ALL PRIVILEGES ON DATABASE cinema_booking TO cinema_user;
```
Если PostgreSQL 15+ и Prisma ругается на права схемы `public`, выполните:
```bash
psql -U postgres -d cinema_booking -c "ALTER SCHEMA public OWNER TO cinema_user;"
```
Пароль `cinema_password` замените на свой (и в `.env`).

## Шаг 3. Настройте подключение
```bash
cp .env.example .env
```
В `.env` проверьте строку (формат `postgresql://ПОЛЬЗОВАТЕЛЬ:ПАРОЛЬ@хост:порт/БАЗА`):
```
DATABASE_URL="postgresql://cinema_user:cinema_password@localhost:5432/cinema_booking?schema=public"
```
Задайте также длинный случайный `JWT_SECRET`.

## Шаг 4. Создайте таблицы — способ А (основной, через Prisma)
```bash
npm install
npx prisma generate
npx prisma migrate deploy
```
Создаются таблицы `User`, `Movie`, `Hall`, `Session`, `Booking`, enum `Role`, внешние ключи и уникальный индекс `(sessionId, seatNumber)` — всё из `prisma/migrations/.../migration.sql`.

### Способ Б (только SQL, без Prisma-миграций)
```bash
psql -U cinema_user -d cinema_booking -f sql/02_schema.sql
```
Используйте **либо А, либо Б, не оба**. Если взяли Б, а потом хотите Prisma: `npx prisma migrate resolve --applied 20261210000000_init` и `npx prisma migrate resolve --applied 20261210010000_add_poster_url`.

## Шаг 5. Заполните данными
Основной путь — seed (он хеширует пароли Argon2id, чего чистый SQL не умеет):
```bash
npm run db:seed
```
Создаст admin, user, «Зал 1» (56 мест), 3 фильма и 9 сеансов на завтра.

Альтернатива без пользователей — `sql/03_seed_demo.sql` (залы, фильмы, сеансы). Запускайте её только на пустой БД и не вместе с `db:seed`, иначе данные задвоятся:
```bash
psql -U cinema_user -d cinema_booking -f sql/03_seed_demo.sql
```

## Шаг 6. Проверьте, что всё создалось
```bash
psql -U cinema_user -d cinema_booking -f sql/04_checks.sql
```
Файл показывает таблицы, JOIN сеансов с фильмами и залами, свободные места, брони и префикс хеша пароля (`$argon2id$…` — значит пароль не хранится открыто).

Полезные команды внутри `psql -U cinema_user -d cinema_booking`:
```
\dt                 список таблиц
\d "Booking"        структура таблицы, ключи, индексы
SELECT * FROM "User";
```
Имена таблиц и полей регистрозависимы, поэтому их нужно писать в **двойных кавычках**.

## Шаг 7. Проверка ограничений на защите
```sql
-- двойная бронь места → ошибка unique violation
INSERT INTO "Booking"("seatNumber","userId","sessionId") VALUES (5,1,1);
INSERT INTO "Booking"("seatNumber","userId","sessionId") VALUES (5,1,1);

-- нельзя удалить зал, у которого есть сеансы → ошибка foreign key
DELETE FROM "Hall" WHERE id = 1;

-- сделать пользователя админом (только вручную в БД)
UPDATE "User" SET "role" = 'admin' WHERE "email" = 'user@cinema.local';
```

## Шаг 8. Сбросить всё и начать заново
```bash
npx prisma migrate reset      # удалит данные, применит миграции, запустит seed
```
Или вручную: `psql -U postgres -c "DROP DATABASE cinema_booking;"` и снова шаги 2–5.

## Типичные ошибки
| Ошибка | Причина / решение |
|---|---|
| `password authentication failed` | неверный пароль в `DATABASE_URL` |
| `database "cinema_booking" does not exist` | не выполнен шаг 2 |
| `permission denied for schema public` | команда `ALTER SCHEMA public OWNER TO cinema_user;` |
| `relation "User" does not exist` | таблица в кавычках, либо не применена миграция (шаг 4) |
| `P1001 Can't reach database server` | PostgreSQL не запущен или неверный порт |
