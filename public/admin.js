// Админ-панель (видна только роли admin): фильмы, постеры, сеансы. Все права проверяет сервер (403 для не-админа).
const adminBackdrop = el("div", { className: "modal-backdrop", id: "adminModal" });
adminBackdrop.setAttribute("aria-hidden", "true");
document.body.appendChild(adminBackdrop);
adminBackdrop.addEventListener("click", (e) => { if (e.target === adminBackdrop) closeAdmin(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAdmin(); });
function closeAdmin() { adminBackdrop.classList.remove("open"); adminBackdrop.setAttribute("aria-hidden", "true"); }

/* Пункт меню «Админ»: показывается только администратору */
const adminLink = el("a", { href: "#admin", textContent: "Админ" });
adminLink.addEventListener("click", (e) => { e.preventDefault(); openAdmin(); });
document.querySelector(".nav-links").appendChild(adminLink);
function updateAdminLink() { adminLink.style.display = currentUser?.role === "admin" ? "" : "none"; }
const baseRenderProfileButton = renderProfileButton;
renderProfileButton = function () { baseRenderProfileButton(); updateAdminLink(); };
updateAdminLink();

const adminField = (label, name, type = "text", extra = {}) => el("label", {}, label, el("input", { name, type, required: true, ...extra }));

async function openAdmin() {
  if (currentUser?.role !== "admin") return notify("Раздел доступен только администратору.");
  adminBackdrop.classList.add("open");
  adminBackdrop.setAttribute("aria-hidden", "false");
  await renderAdmin();
}

async function renderAdmin(message = "") {
  const [movies, halls] = await Promise.all([api("/movies"), api("/halls")]);

  const close = el("button", { className: "close-modal", type: "button", textContent: "×" });
  close.addEventListener("click", closeAdmin);
  const status = el("div", { className: `auth-error${message ? " admin-ok" : ""}`, role: "alert", textContent: message });
  const fail = (err) => { status.className = "auth-error"; status.textContent = err.message; };

  /* --- Добавить фильм --- */
  const movieForm = el("form", { className: "auth-form" },
    adminField("НАЗВАНИЕ", "title", "text", { maxLength: 150 }),
    adminField("ЖАНР", "genre", "text", { maxLength: 60 }),
    adminField("ДЛИТЕЛЬНОСТЬ (МИН)", "durationMinutes", "number", { min: 1, max: 600 }),
    adminField("РЕЙТИНГ (0–10, НЕОБЯЗАТЕЛЬНО)", "rating", "number", { min: 0, max: 10, step: "0.1", required: false }),
    adminField("ССЫЛКА НА ПОСТЕР (НЕОБЯЗАТЕЛЬНО)", "posterUrl", "text", { required: false, placeholder: "https://... или /posters/name.jpg" }),
    el("button", { className: "confirm-button", type: "submit" }, "Добавить фильм", el("span", { textContent: "+" })));
  movieForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(movieForm));
    const body = { title: f.title, genre: f.genre, durationMinutes: Number(f.durationMinutes) };
    if (f.rating !== "") body.rating = Number(f.rating);
    if (f.posterUrl.trim()) body.posterUrl = f.posterUrl.trim();
    try { await api("/movies", { method: "POST", auth: true, body }); await loadMovies(); await renderAdmin(`Фильм «${f.title}» добавлен.`); }
    catch (err) { fail(err); }
  });

  /* --- Список фильмов: сменить постер / удалить --- */
  const rows = movies.map((m) => {
    const poster = el("input", { type: "text", value: m.posterUrl || "", placeholder: "ссылка на постер" });
    const save = el("button", { className: "time-chip", type: "button", textContent: "Сменить постер" });
    save.addEventListener("click", async () => {
      try { await api(`/movies/${m.id}`, { method: "PATCH", auth: true, body: { posterUrl: poster.value.trim() || null } }); await loadMovies(); await renderAdmin(`Постер «${m.title}» обновлён.`); }
      catch (err) { fail(err); }
    });
    const del = el("button", { className: "time-chip", type: "button", textContent: "Удалить" });
    del.addEventListener("click", async () => {
      if (!confirm(`Удалить фильм «${m.title}» вместе с его сеансами и билетами?`)) return;
      try { await api(`/movies/${m.id}`, { method: "DELETE", auth: true }); await loadMovies(); await renderAdmin(`Фильм «${m.title}» удалён.`); }
      catch (err) { fail(err); }
    });
    return el("div", { className: "admin-row" }, el("strong", { textContent: m.title }), poster, save, del);
  });

  /* --- Добавить сеанс --- */
  const movieSelect = el("select", { name: "movieId", required: true }, ...movies.map((m) => el("option", { value: m.id, textContent: m.title })));
  const hallSelect = el("select", { name: "hallId", required: true }, ...halls.map((h) => el("option", { value: h.id, textContent: `${h.name} (${h.seatsCount} мест)` })));
  const sessionForm = el("form", { className: "auth-form" },
    el("label", {}, "ФИЛЬМ", movieSelect), el("label", {}, "ЗАЛ", hallSelect),
    adminField("ДАТА И ВРЕМЯ", "startsAt", "datetime-local"),
    adminField("ЦЕНА (₸)", "price", "number", { min: 0, value: 2500 }),
    el("button", { className: "confirm-button", type: "submit" }, "Добавить сеанс", el("span", { textContent: "+" })));
  sessionForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(sessionForm));
    try {
      await api("/sessions", { method: "POST", auth: true, body: { movieId: Number(f.movieId), hallId: Number(f.hallId), price: Number(f.price), startsAt: new Date(f.startsAt).toISOString() } });
      await renderAdmin("Сеанс добавлен.");
    } catch (err) { fail(err); }
  });

  const heading = (t) => el("div", { className: "modal-eyebrow admin-heading", textContent: t });
  const section = el("section", { className: "booking-modal admin-modal" },
    close, el("div", { className: "modal-eyebrow", textContent: "ЗИМНИЙ КИНОВЕЧЕР · АДМИНИСТРАТОР" }),
    el("h2", { textContent: "Управление" }), status,
    heading("ФИЛЬМЫ"), ...rows, heading("ДОБАВИТЬ ФИЛЬМ"), movieForm,
    heading("ДОБАВИТЬ СЕАНС"), sessionForm);
  section.setAttribute("role", "dialog");
  section.setAttribute("aria-modal", "true");
  const scroll = adminBackdrop.firstChild?.scrollTop || 0;
  adminBackdrop.replaceChildren(section);
  section.scrollTop = scroll;
}
