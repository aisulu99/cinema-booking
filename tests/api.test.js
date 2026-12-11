// Сквозные тесты API. Перед запуском: БД готова, seed выполнен, сервер запущен (npm start).
// Запуск: npm test   (адрес можно сменить: BASE_URL=http://localhost:3000)
import test from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const ADMIN = { email: process.env.ADMIN_EMAIL || "admin@cinema.local", password: process.env.ADMIN_PASSWORD || "Admin12345" };
const stamp = Date.now();
const newUser = { email: `student${stamp}@mail.kz`, name: "Студент", password: "Student123" };

async function call(method, path, { body, token } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

let userToken, adminToken, movieId, sessionId;

test("регистрация: роль всегда user, passwordHash не возвращается", async () => {
  const r = await call("POST", "/api/auth/register", { body: newUser });
  assert.equal(r.status, 201);
  assert.equal(r.data.role, "user");
  assert.equal(r.data.passwordHash, undefined);
});

test("регистрация с role=admin отклоняется (400)", async () => {
  const r = await call("POST", "/api/auth/register", { body: { ...newUser, email: `x${stamp}@mail.kz`, role: "admin" } });
  assert.equal(r.status, 400);
});

test("повторная регистрация → 409", async () => {
  assert.equal((await call("POST", "/api/auth/register", { body: newUser })).status, 409);
});

test("login: неверный пароль → 401, верный → JWT", async () => {
  assert.equal((await call("POST", "/api/auth/login", { body: { email: newUser.email, password: "wrong" } })).status, 401);
  userToken = (await call("POST", "/api/auth/login", { body: newUser })).data.accessToken;
  adminToken = (await call("POST", "/api/auth/login", { body: ADMIN })).data.accessToken;
  assert.ok(userToken && adminToken);
});

test("без JWT → 401, user на admin-маршруте → 403", async () => {
  const body = { title: "Тест", genre: "Драма", durationMinutes: 90 };
  assert.equal((await call("POST", "/api/movies", { body })).status, 401);
  assert.equal((await call("POST", "/api/movies", { body, token: userToken })).status, 403);
});

test("admin: полный CRUD фильма", async () => {
  const created = await call("POST", "/api/movies", { token: adminToken, body: { title: "Тест", genre: "Драма", durationMinutes: 90 } });
  assert.equal(created.status, 201);
  movieId = created.data.id;
  assert.equal((await call("GET", "/api/movies")).status, 200);
  assert.equal((await call("GET", `/api/movies/${movieId}`)).status, 200);
  const patched = await call("PATCH", `/api/movies/${movieId}`, { token: adminToken, body: { title: "Тест 2" } });
  assert.equal(patched.data.title, "Тест 2");
  assert.equal((await call("PATCH", `/api/movies/${movieId}`, { token: adminToken, body: { durationMinutes: "abc" } })).status, 400);
  assert.equal((await call("GET", "/api/movies/999999")).status, 404);
});

test("сеанс + связанная выборка фильма с сеансами", async () => {
  const halls = (await call("GET", "/api/halls")).data;
  const startsAt = new Date(Date.now() + 86400000).toISOString();
  const s = await call("POST", "/api/sessions", { token: adminToken, body: { startsAt, price: 2500, movieId, hallId: halls[0].id } });
  assert.equal(s.status, 201);
  sessionId = s.data.id;
  const movie = await call("GET", `/api/movies/${movieId}`);
  assert.equal(movie.data.sessions.length, 1);
  assert.ok(movie.data.sessions[0].hall);
});

test("бронирование: успех, повтор мест → 409, чужое не видно", async () => {
  const ok = await call("POST", "/api/bookings", { token: userToken, body: { sessionId, seats: [1, 2] } });
  assert.equal(ok.status, 201);
  assert.equal(ok.data.length, 2);
  assert.equal((await call("POST", "/api/bookings", { token: userToken, body: { sessionId, seats: [2, 3] } })).status, 409);
  assert.equal((await call("POST", "/api/bookings", { token: userToken, body: { sessionId, seats: [3], userId: 1 } })).status, 400);
  const session = await call("GET", `/api/sessions/${sessionId}`);
  assert.deepEqual(session.data.takenSeats, [1, 2]);
  assert.equal((await call("GET", "/api/bookings")).status, 401);
  const mine = await call("GET", "/api/bookings", { token: userToken });
  assert.equal(mine.data.length, 2);
});

test("очистка: admin удаляет фильм (сеансы удаляются каскадом) → 204, затем 404", async () => {
  assert.equal((await call("DELETE", `/api/movies/${movieId}`, { token: adminToken })).status, 204);
  assert.equal((await call("GET", `/api/movies/${movieId}`)).status, 404);
});
