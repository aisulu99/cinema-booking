// Вход / регистрация, постеры фильмов из API. Снег и demo-логика бронирования (app.js) не изменены.
const TOKEN_KEY = "cinema_token";
const store = {
  get() { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set(v) { try { localStorage.setItem(TOKEN_KEY, v); } catch { /* ignore */ } },
  clear() { try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } },
};

let currentUser = null;
let pendingMovie = null; // фильм, который пользователь хотел забронировать до входа

async function api(path, { method = "GET", body, auth = false } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = store.get();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const details = data?.details?.map((d) => d.message).join("; ");
    const err = new Error(details || data?.error || "Ошибка запроса");
    err.status = res.status;
    throw err;
  }
  return data;
}

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

/* ---------- Кнопка профиля (убираем demo-обработчик из app.js) ---------- */
const oldButton = document.getElementById("profileButton");
const profileButton = oldButton.cloneNode(true);
oldButton.replaceWith(profileButton);

function renderProfileButton() {
  profileButton.replaceChildren(el("span", { className: "profile-icon", textContent: "♙" }), currentUser ? currentUser.name : "Войти");
}

/* ---------- Модальное окно ---------- */
const backdrop = el("div", { className: "modal-backdrop", id: "authModal" });
backdrop.setAttribute("aria-hidden", "true");
document.body.appendChild(backdrop);

function openModal() { backdrop.classList.add("open"); backdrop.setAttribute("aria-hidden", "false"); }
function closeModal() { backdrop.classList.remove("open"); backdrop.setAttribute("aria-hidden", "true"); }
backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeModal(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

function shell(title, ...content) {
  const close = el("button", { className: "close-modal", type: "button", textContent: "×" });
  close.setAttribute("aria-label", "Закрыть");
  close.addEventListener("click", closeModal);
  const section = el("section", { className: "booking-modal auth-modal" },
    close, el("div", { className: "modal-eyebrow", textContent: "ЗИМНИЙ КИНОВЕЧЕР · АККАУНТ" }),
    el("h2", { textContent: title }), ...content);
  section.setAttribute("role", "dialog");
  section.setAttribute("aria-modal", "true");
  backdrop.replaceChildren(section);
}

function field(label, name, type, extra = {}) {
  const input = el("input", { name, type, required: true, ...extra });
  return el("label", {}, label, input);
}

function showAuth(mode = "login") {
  const isLogin = mode === "login";
  const tabs = el("div", { className: "auth-tabs" });
  [["login", "Вход"], ["register", "Регистрация"]].forEach(([m, text]) => {
    const tab = el("button", { type: "button", className: `auth-tab${m === mode ? " active" : ""}`, textContent: text });
    tab.addEventListener("click", () => showAuth(m));
    tabs.appendChild(tab);
  });

  const error = el("div", { className: "auth-error", role: "alert" });
  const submit = el("button", { className: "confirm-button", type: "submit" }, isLogin ? "Войти" : "Создать аккаунт", el("span", { textContent: "→" }));
  const form = el("form", { className: "auth-form", noValidate: false },
    ...(isLogin ? [] : [field("ИМЯ", "name", "text", { minLength: 2, maxLength: 80, autocomplete: "name" })]),
    field("EMAIL", "email", "email", { autocomplete: "email" }),
    field("ПАРОЛЬ", "password", "password", { minLength: isLogin ? 1 : 8, autocomplete: isLogin ? "current-password" : "new-password" }),
    error, submit);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    error.textContent = "";
    submit.disabled = true;
    const data = Object.fromEntries(new FormData(form));
    try {
      if (!isLogin) await api("/auth/register", { method: "POST", body: data });
      const result = await api("/auth/login", { method: "POST", body: { email: data.email, password: data.password } });
      store.set(result.accessToken);
      currentUser = result.user;
      renderProfileButton();
      closeModal();
      notify(`Добро пожаловать, ${currentUser.name}!`);
      if (pendingMovie) { const movie = pendingMovie; pendingMovie = null; openMovieBooking(movie); }
    } catch (err) {
      error.textContent = err.message;
    } finally {
      submit.disabled = false;
    }
  });

  shell(isLogin ? "Вход" : "Регистрация", tabs, form);
  openModal();
  form.querySelector("input")?.focus();
}

function showAccount() {
  const bookingsBox = el("div", { className: "my-bookings" });
  renderMyBookings(bookingsBox); // см. booking.js
  const logout = el("button", { className: "confirm-button", type: "button" }, "Выйти", el("span", { textContent: "→" }));
  logout.addEventListener("click", () => {
    store.clear();
    currentUser = null;
    renderProfileButton();
    closeModal();
    notify("Вы вышли из аккаунта.");
  });
  shell("Ваш аккаунт",
    el("div", { className: "account-box" },
      el("div", {}, "Имя: ", el("b", { textContent: currentUser.name })),
      el("div", {}, "Email: ", el("b", { textContent: currentUser.email })),
      el("div", {}, "Роль: ", el("b", { textContent: currentUser.role }))),
    bookingsBox, logout);
  openModal();
}

function notify(message) {
  const t = document.getElementById("toast");
  t.textContent = message;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2600);
}

profileButton.addEventListener("click", () => (currentUser ? showAccount() : showAuth("login")));

/* ---------- Восстановление сессии ---------- */
async function restoreSession() {
  if (!store.get()) return;
  try {
    currentUser = await api("/auth/me", { auth: true });
  } catch (err) {
    if (err.status === 401) store.clear();
  }
  renderProfileButton();
}

/* ---------- Фильмы и постеры из API ---------- */
const posterClasses = ["poster-one", "poster-two", "poster-three"];

function formatDuration(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return `${h ? `${h} ч ` : ""}${m ? `${m} мин` : ""}`.trim();
}

function movieCard(movie, index) {
  const poster = el("div", { className: `poster ${posterClasses[index % 3]}` });
  if (movie.posterUrl) {
    const img = el("img", { src: movie.posterUrl, alt: movie.title, loading: "lazy" });
    // Если картинка не загрузилась — остаётся оформленный постер-заглушка
    img.addEventListener("error", () => {
      img.remove();
      poster.querySelector(".poster-caption")?.remove();
      poster.appendChild(el("div", { className: "poster-art", textContent: movie.title }));
    });
    poster.append(img, el("span", { className: "poster-caption", textContent: movie.title }));
  } else {
    poster.appendChild(el("div", { className: "poster-art", textContent: movie.title }));
  }

  // Картинка — ссылка на постер, подпись — название фильма
  const posterNode = movie.posterUrl
    ? el("a", { className: "poster-link", href: movie.posterUrl, target: "_blank", rel: "noopener", title: movie.title }, poster)
    : poster;

  const rating = movie.rating != null ? `★ ${Number(movie.rating).toFixed(1)}` : "";
  const button = el("button", { className: "movie-button", type: "button" }, "Выбрать сеанс ", el("span", { textContent: "→" }));
  button.addEventListener("click", () => openMovieBooking(movie)); // см. booking.js

  return el("article", { className: "movie-card" },
    posterNode,
    el("div", { className: "movie-info" },
      el("div", {}, el("h3", { textContent: movie.title }), el("p", { textContent: `${movie.genre} · ${formatDuration(movie.durationMinutes)}` })),
      el("span", { className: "rating", textContent: rating })),
    button);
}

async function loadMovies() {
  try {
    const movies = await api("/movies");
    if (!movies.length) return;
    document.getElementById("movieGrid").replaceChildren(...movies.map(movieCard));
  } catch {
    /* API недоступен — остаётся статическая разметка из index.html */
  }
}

renderProfileButton();
restoreSession();
loadMovies();
