# CINEMA — REST API бронирования билетов в кинотеатр

Курсовая работа ПМ4 «Разработка браузерных приложений». Стек: Node.js (ES Modules), Express 5, Prisma ORM, PostgreSQL, JWT, Argon2id.
Фронтенд (`public/`) отдаётся этим же сервером.

## Что нужно установить

1. **Node.js** 20 или новее: https://nodejs.org (кнопка LTS). Проверка: `node -v`, `npm -v`.
2. **PostgreSQL** 15 или новее: https://www.postgresql.org/download/windows/. При установке задайте пароль пользователю `postgres` и оставьте порт 5432. Вместе с ним ставится pgAdmin. Проверка: `psql --version` (если команда не найдена, используйте полный путь, например `"C:\Program Files\PostgreSQL\18\bin\psql.exe"`).
3. **Git** (для GitHub): https://git-scm.com.
4. Редактор кода, например VS Code.

Подробная инструкция по базе данных: `SQL_INSTRUCTION.md`.

## Быстрый старт

```bash
npm install
cp .env.example .env          # затем отредактируйте DATABASE_URL и JWT_SECRET
# создать БД (см. SQL_INSTRUCTION.md, шаг 3)
npx prisma generate
npx prisma migrate deploy     # создаёт таблицы
npm run db:seed               # админ, тестовый пользователь, фильмы, сеансы
npm start                     # http://localhost:3000
npm test                      # сквозные тесты (сервер должен быть запущен)
```

Тестовые учётные записи после seed: `admin@cinema.local / Admin12345` (admin), `user@cinema.local / User12345` (user).

## ER-диаграмма

```mermaid
erDiagram
    USER ||--o{ BOOKING : "делает"
    SESSION ||--o{ BOOKING : "содержит"
    MOVIE ||--o{ SESSION : "показывается на"
    HALL ||--o{ SESSION : "проходит в"
    USER { int id PK
           string email UK
           string name
           enum role
           string passwordHash
           datetime createdAt }
    MOVIE { int id PK
            string title
            string genre
            string description
            int durationMinutes
            decimal rating
            datetime createdAt }
    HALL { int id PK
           string name UK
           int seatsCount }
    SESSION { int id PK
              datetime startsAt
              int price
              int movieId FK
              int hallId FK }
    BOOKING { int id PK
              int seatNumber
              datetime createdAt
              int userId FK
              int sessionId FK }
```

Ограничение `UNIQUE (sessionId, seatNumber)` в `Booking` делает двойную бронь места невозможной на уровне БД.

## Структура

```
server.js              запуск
src/app.js             Express-приложение
src/config/            env.js, prisma.js
src/routes/            маршруты
src/controllers/       HTTP-слой
src/services/          бизнес-логика + Prisma
src/middleware/        requireAuth, requireRole, validate, errorHandler
prisma/                schema.prisma, migrations/, seed.js
sql/                   SQL-скрипты
public/                фронтенд: index.html, auth.js, booking.js, стили
tests/                 api.test.js
```
Поток: Route → Controller → Service → Prisma → PostgreSQL.

## Права доступа

| Действие | guest | user | admin |
|---|:-:|:-:|:-:|
| Регистрация, вход, просмотр фильмов/залов/сеансов | ✔ | ✔ | ✔ |
| Создать бронь, видеть и отменять **свои** брони | – | ✔ | ✔ |
| Видеть/отменять **любые** брони | – | – | ✔ |
| CRUD фильмов, залов, сеансов (POST/PATCH/DELETE) | – | – | ✔ |

Защищённые запросы: заголовок `Authorization: Bearer <accessToken>`. Владелец брони берётся из токена (`req.user.id`), `userId` из тела запроса не принимается. Роль `admin` через регистрацию получить нельзя.

## Эндпоинты

Все запросы и ответы — JSON. Общий формат ошибки: `{ "error": "текст", "details": [...] }`.
Коды: 200, 201, 204 (удаление), 400 (валидация), 401 (нет/неверный JWT), 403 (мало прав), 404, 409 (конфликт), 500.

| Метод | URL | Доступ | Назначение | Успех | Ошибки |
|---|---|---|---|---|---|
| POST | `/api/auth/register` | guest | регистрация (роль user) | 201 | 400, 409 |
| POST | `/api/auth/login` | guest | вход, выдача JWT | 200 | 400, 401 |
| GET | `/api/auth/me` | user, admin | текущий пользователь | 200 | 401 |
| GET | `/api/movies?genre=` | все | список фильмов | 200 | 400 |
| GET | `/api/movies/:id` | все | фильм + сеансы + залы (`include`) | 200 | 400, 404 |
| POST | `/api/movies` | admin | создать фильм | 201 | 400, 401, 403 |
| PATCH | `/api/movies/:id` | admin | изменить фильм | 200 | 400, 401, 403, 404 |
| DELETE | `/api/movies/:id` | admin | удалить фильм (с его сеансами) | 204 | 401, 403, 404 |
| GET | `/api/halls`, `/api/halls/:id` | все | залы | 200 | 404 |
| POST/PATCH/DELETE | `/api/halls[/:id]` | admin | управление залами | 201/200/204 | 400, 401, 403, 404, 409 |
| GET | `/api/sessions?movieId=` | все | список сеансов (с фильмом и залом) | 200 | 400 |
| GET | `/api/sessions/:id` | все | сеанс + `takenSeats` | 200 | 404 |
| POST/PATCH/DELETE | `/api/sessions[/:id]` | admin | управление сеансами | 201/200/204 | 400, 401, 403, 404 |
| POST | `/api/bookings` | user, admin | забронировать места | 201 | 400, 401, 404, 409 |
| GET | `/api/bookings` | user, admin | свои брони (admin — все) | 200 | 401 |
| GET | `/api/bookings/:id` | владелец, admin | одна бронь | 200 | 401, 403, 404 |
| DELETE | `/api/bookings/:id` | владелец, admin | отменить бронь | 204 | 401, 403, 404 |

### Примеры

**POST /api/auth/register**
```json
// Request
{ "email": "student@mail.kz", "name": "Студент", "password": "Student123" }
// Response 201
{ "id": 3, "email": "student@mail.kz", "name": "Студент", "role": "user", "createdAt": "2026-12-10T10:00:00.000Z" }
```

**POST /api/auth/login**
```json
// Request
{ "email": "student@mail.kz", "password": "Student123" }
// Response 200
{ "accessToken": "<JWT>", "user": { "id": 3, "email": "student@mail.kz", "name": "Студент", "role": "user" } }
```

**POST /api/movies** (`Authorization: Bearer <accessToken>`, admin)
```json
// Request
{ "title": "Новый фильм", "genre": "Драма", "durationMinutes": 120, "rating": 8.0 }
// Response 201
{ "id": 4, "title": "Новый фильм", "genre": "Драма", "description": null, "durationMinutes": 120, "rating": "8", "createdAt": "..." }
```
(`rating` — тип Decimal, Prisma сериализует его строкой.)

**POST /api/bookings** (`Authorization: Bearer <accessToken>`)
```json
// Request
{ "sessionId": 1, "seats": [7, 8] }
// Response 201
[ { "id": 1, "seatNumber": 7, "userId": 3, "sessionId": 1, "createdAt": "...", "session": { "...": "..." } },
  { "id": 2, "seatNumber": 8, "userId": 3, "sessionId": 1, "createdAt": "...", "session": { "...": "..." } } ]
// Response 409 (место занято)
{ "error": "Места уже заняты: 7" }
```

### Примеры по всем эндпоинтам

Во всех защищённых запросах: `Authorization: Bearer <accessToken>`. Ошибки имеют вид `{ "error": "текст" }`; ошибки валидации дополнительно содержат `details`.

**GET /api/auth/me** (user, admin)
```json
// Response 200
{ "id": 3, "email": "student@mail.kz", "name": "Студент", "role": "user" }
// Response 401 (нет или неверный токен)
{ "error": "Требуется заголовок Authorization: Bearer <accessToken>" }
```

**GET /api/movies?genre=Драма** (все)
```json
// Response 200
[ { "id": 3, "title": "Последний снег", "genre": "Драма", "description": null, "posterUrl": "/posters/last-snow.svg", "durationMinutes": 118, "rating": "8.4", "createdAt": "2026-12-10T01:51:50.532Z" } ]
```

**GET /api/movies/1** (все): фильм вместе с сеансами и залами
```json
// Response 200
{ "id": 1, "title": "Полярная звезда", "genre": "Приключения", "durationMinutes": 106, "rating": "9.1",
  "sessions": [ { "id": 1, "startsAt": "2026-12-11T13:30:00.000Z", "price": 2500, "movieId": 1, "hallId": 1,
                  "hall": { "id": 1, "name": "Зал 1", "seatsCount": 56 } } ] }
// Response 404
{ "error": "Фильм не найден" }
```

**PATCH /api/movies/1** (admin)
```json
// Request (любое подмножество полей)
{ "title": "Полярная звезда 2", "rating": 9.3 }
// Response 200: обновлённый фильм
// Response 400 (ошибка валидации)
{ "error": "Ошибка валидации", "details": [ { "field": "durationMinutes", "message": "Expected number, received string" } ] }
```

**DELETE /api/movies/1** (admin): `204 No Content`, тела нет. Сеансы фильма удаляются каскадом. Если фильма нет: `404`.

**GET /api/halls**, **GET /api/halls/1** (все)
```json
// Response 200
[ { "id": 1, "name": "Зал 1", "seatsCount": 56 } ]
```

**POST /api/halls** (admin)
```json
// Request
{ "name": "Зал 2", "seatsCount": 80 }
// Response 201
{ "id": 2, "name": "Зал 2", "seatsCount": 80 }
// Response 409 (имя уже занято)
{ "error": "Запись с такими данными уже существует" }
```

**PATCH /api/halls/2** (admin): `{ "seatsCount": 90 }` возвращает `200` и зал. **DELETE /api/halls/2** (admin): `204`; если в зале есть сеансы, то `409 { "error": "Нельзя удалить зал: в нём есть сеансы" }`.

**GET /api/sessions?movieId=1** (все)
```json
// Response 200
[ { "id": 1, "startsAt": "2026-12-11T13:30:00.000Z", "price": 2500, "movieId": 1, "hallId": 1,
    "movie": { "id": 1, "title": "Полярная звезда" }, "hall": { "id": 1, "name": "Зал 1", "seatsCount": 56 } } ]
```

**GET /api/sessions/1** (все): сеанс, фильм, зал и занятые места
```json
// Response 200
{ "id": 1, "startsAt": "2026-12-11T13:30:00.000Z", "price": 2500, "movie": { "...": "..." }, "hall": { "...": "..." },
  "takenSeats": [3, 7, 8] }
```

**POST /api/sessions** (admin)
```json
// Request
{ "startsAt": "2026-12-20T18:30:00.000Z", "price": 3000, "movieId": 1, "hallId": 1 }
// Response 201: созданный сеанс с фильмом и залом
// Response 404 (нет такого фильма или зала)
{ "error": "Фильм не найден" }
```

**PATCH /api/sessions/1** (admin): `{ "price": 3500 }` возвращает `200`. **DELETE /api/sessions/1** (admin): `204`.

**GET /api/bookings** (user: свои брони; admin: все)
```json
// Response 200
[ { "id": 5, "seatNumber": 7, "userId": 3, "sessionId": 1, "createdAt": "2026-12-11T05:00:00.000Z",
    "session": { "id": 1, "startsAt": "2026-12-11T13:30:00.000Z", "movie": { "id": 1, "title": "Полярная звезда" }, "hall": { "id": 1, "name": "Зал 1" } } } ]
```

**GET /api/bookings/5** (владелец или admin): одна бронь, `200`. Чужая бронь: `403 { "error": "Это бронирование принадлежит другому пользователю" }`, несуществующая: `404`.

**DELETE /api/bookings/5** (владелец или admin): `204`. Так отменяется бронь и место снова становится свободным.

**Ошибки при бронировании (POST /api/bookings)**
```json
// 400: место вне зала или неверное тело запроса, например userId в теле
{ "error": "В зале «Зал 1» только 56 мест" }
// 409: место уже занято или сеанс начался
{ "error": "Места уже заняты: 7" }
```

### Проверка прав (демо для защиты)

```bash
curl -i -X POST localhost:3000/api/movies -H "Content-Type: application/json" -d '{}'           # 401
curl -i -X POST localhost:3000/api/movies -H "Authorization: Bearer <userToken>" \
     -H "Content-Type: application/json" -d '{"title":"T","genre":"G","durationMinutes":90}'     # 403
curl -i -X POST localhost:3000/api/movies -H "Authorization: Bearer <adminToken>" \
     -H "Content-Type: application/json" -d '{"title":"T","genre":"G","durationMinutes":90}'     # 201
```

## Сайт (фронтенд)

Сайт отдаётся тем же сервером по адресу http://localhost:3000 и работает с API:
- **Вход и регистрация:** кнопка в правом верхнем углу (`public/auth.js`). Токен хранится в браузере.
- **Фильмы и постеры:** берутся из `GET /api/movies`, ссылка на картинку хранится в поле `posterUrl`.
- **Бронирование:** кнопка «Выбрать сеанс» открывает реальные сеансы фильма (`GET /api/sessions`) и схему зала с занятыми местами (`GET /api/sessions/:id`). Бронь сохраняется через `POST /api/bookings` в PostgreSQL. Для бронирования нужен вход; если место занял другой пользователь, сайт покажет ошибку 409 и обновит схему (`public/booking.js`).
- **Мои бронирования:** в окне аккаунта (клик по имени) список броней и кнопка «Отменить» (`GET` и `DELETE /api/bookings`). Админ видит все брони.

Если сеансы закончились, добавьте новые: `psql -U cinema_user -d cinema_booking -f sql/06_add_sessions.sql` или `POST /api/sessions` от админа.

## Безопасность
Пароли хешируются Argon2id; `passwordHash` не попадает в ответы; секреты только в `.env` (в `.gitignore`); входные данные валидируются zod; `role` при регистрации запрещена схемой.
