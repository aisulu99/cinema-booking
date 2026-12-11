// Реальное бронирование: сеансы и занятые места берутся из API, бронь сохраняется в PostgreSQL.
// Использует функции из auth.js (api, el, notify, showAuth, currentUser, store).
const bState = { movie: null, sessions: [], sessionId: null, detail: null, selected: [], error: "", busy: false };

const bBackdrop = el("div", { className: "modal-backdrop", id: "realBooking" });
bBackdrop.setAttribute("aria-hidden", "true");
document.body.appendChild(bBackdrop);
bBackdrop.addEventListener("click", (e) => { if (e.target === bBackdrop) closeRealBooking(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeRealBooking(); });

function closeRealBooking() { bBackdrop.classList.remove("open"); bBackdrop.setAttribute("aria-hidden", "true"); }

function fmtSession(s) {
  return new Date(s.startsAt).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).replace(",", " ·");
}
const money = (n) => `${n.toLocaleString("ru-RU")} ₸`;

async function openMovieBooking(movie) {
  if (!currentUser) {
    pendingMovie = movie;
    notify("Войдите в аккаунт, чтобы забронировать места.");
    showAuth("login");
    return;
  }
  Object.assign(bState, { movie, sessions: [], sessionId: null, detail: null, selected: [], error: "", busy: true });
  renderBooking();
  bBackdrop.classList.add("open");
  bBackdrop.setAttribute("aria-hidden", "false");
  try {
    const all = await api(`/sessions?movieId=${movie.id}`);
    bState.sessions = all.filter((s) => new Date(s.startsAt) > new Date());
    bState.busy = false;
    if (bState.sessions.length) await selectSession(bState.sessions[0].id);
  } catch (err) {
    bState.error = err.message;
  }
  bState.busy = false;
  renderBooking();
}

async function selectSession(id) {
  bState.sessionId = id;
  bState.selected = [];
  bState.error = "";
  try {
    bState.detail = await api(`/sessions/${id}`);
  } catch (err) {
    bState.error = err.message;
  }
  renderBooking();
}

function toggleSeat(n) {
  const i = bState.selected.indexOf(n);
  if (i >= 0) bState.selected.splice(i, 1);
  else if (bState.selected.length < 10) bState.selected.push(n);
  else bState.error = "Не более 10 мест за одно бронирование";
  bState.selected.sort((a, b) => a - b);
  renderBooking();
}

async function confirmBooking() {
  bState.busy = true;
  bState.error = "";
  renderBooking();
  try {
    const created = await api("/bookings", { method: "POST", auth: true, body: { sessionId: bState.sessionId, seats: bState.selected } });
    bState.busy = false;
    notify(`Забронировано! Места: ${created.map((b) => b.seatNumber).join(", ")}`);
    showTickets(); // сразу показываем купленные билеты
    return;
  } catch (err) {
    bState.busy = false;
    if (err.status === 401) { // токен истёк
      store.clear(); currentUser = null; renderProfileButton();
      closeRealBooking(); pendingMovie = bState.movie; showAuth("login");
      return;
    }
    bState.error = err.message;
    if (err.status === 409) { // кто-то занял место раньше — обновляем схему зала
      try { bState.detail = await api(`/sessions/${bState.sessionId}`); } catch { /* ignore */ }
      bState.selected = [];
    }
  }
  renderBooking();
}

function renderBooking() {
  const { movie, sessions, detail, selected } = bState;
  const close = el("button", { className: "close-modal", type: "button", textContent: "×" });
  close.setAttribute("aria-label", "Закрыть");
  close.addEventListener("click", closeRealBooking);

  const parts = [close,
    el("div", { className: "modal-eyebrow", textContent: "ЗИМНИЙ КИНОВЕЧЕР · БРОНИРОВАНИЕ" }),
    el("h2", { textContent: "Выбор мест" }),
    el("p", { className: "modal-movie", textContent: movie.title })];

  if (!bState.busy && !sessions.length && !bState.error) {
    parts.push(el("p", { className: "demo-note", textContent: "Нет предстоящих сеансов. Администратор может добавить их через POST /api/sessions." }));
  }

  if (sessions.length) {
    const times = el("div", { className: "session-times" });
    sessions.forEach((s) => {
      const chip = el("button", { type: "button", className: `time-chip${s.id === bState.sessionId ? " selected" : ""}`, textContent: fmtSession(s) });
      chip.addEventListener("click", () => selectSession(s.id));
      times.appendChild(chip);
    });
    parts.push(el("div", { className: "session-row" }, el("span", { textContent: detail ? `${detail.hall.name} · ${money(detail.price)} за место` : "Сеансы" }), times));
  }

  if (detail) {
    const taken = new Set(detail.takenSeats);
    const map = el("div", { className: "seat-map" });
    for (let n = 1; n <= detail.hall.seatsCount; n++) {
      const seat = el("button", { type: "button", className: "seat", textContent: String(n) });
      seat.setAttribute("aria-label", `Место ${n}`);
      if (taken.has(n)) { seat.classList.add("taken"); seat.disabled = true; }
      else {
        if (selected.includes(n)) seat.classList.add("chosen");
        seat.addEventListener("click", () => toggleSeat(n));
      }
      map.appendChild(seat);
    }
    const legend = el("div", { className: "seat-legend" });
    legend.innerHTML = '<span><i class="legend-seat free"></i> Свободно</span><span><i class="legend-seat chosen"></i> Выбрано</span><span><i class="legend-seat taken"></i> Занято</span>';
    parts.push(el("div", { className: "hall" },
      el("div", { className: "hall-lights" }, el("span", { textContent: "✦" }), el("span", { textContent: "✦" }), el("span", { textContent: "✦" })),
      el("div", { className: "screen" }, el("span", { textContent: "ЭКРАН" })), map, legend));
  }

  if (bState.error) parts.push(el("div", { className: "auth-error", role: "alert", textContent: bState.error }));

  if (detail) {
    const confirm = el("button", { className: "confirm-button", type: "button", disabled: !selected.length || bState.busy }, bState.busy ? "Сохраняем…" : "Забронировать", el("span", { textContent: "→" }));
    confirm.addEventListener("click", confirmBooking);
    parts.push(el("div", { className: "booking-bottom" },
      el("div", {}, el("span", { className: "muted-label", textContent: "ВЫБРАНО МЕСТ" }), el("strong", { textContent: String(selected.length) }),
        el("span", { className: "total-price", textContent: money(selected.length * detail.price) })), confirm));
  }

  const section = el("section", { className: "booking-modal real-booking" }, ...parts);
  section.setAttribute("role", "dialog");
  section.setAttribute("aria-modal", "true");
  const scroll = bBackdrop.firstChild?.scrollTop || 0;
  bBackdrop.replaceChildren(section);
  section.scrollTop = scroll;
}

/* ---------- Мои бронирования (в окне аккаунта) ---------- */
async function renderMyBookings(box) {
  box.replaceChildren(el("div", { className: "demo-note", textContent: "Загружаем бронирования…" }));
  try {
    const list = await api("/bookings", { auth: true });
    const title = el("div", { className: "modal-eyebrow", textContent: currentUser.role === "admin" ? "ВСЕ БРОНИРОВАНИЯ" : "МОИ БРОНИРОВАНИЯ" });
    if (!list.length) return box.replaceChildren(title, el("div", { className: "demo-note", textContent: "Пока нет бронирований." }));
    const rows = list.map((b) => {
      const cancel = el("button", { className: "time-chip", type: "button", textContent: "Отменить" });
      cancel.addEventListener("click", async () => {
        cancel.disabled = true;
        try { await api(`/bookings/${b.id}`, { method: "DELETE", auth: true }); notify("Бронирование отменено."); }
        catch (err) { notify(err.message); }
        renderMyBookings(box);
      });
      return el("div", { className: "session-row" },
        el("span", { textContent: `${b.session.movie.title} · ${fmtSession(b.session)} · место ${b.seatNumber}` }), cancel);
    });
    box.replaceChildren(title, ...rows);
  } catch (err) {
    box.replaceChildren(el("div", { className: "auth-error", textContent: err.message }));
  }
}

/* ---------- Страница «Мои билеты» (пункт меню) ---------- */
const navLink = el("a", { href: "#tickets", textContent: "Мои билеты" });
document.querySelector(".nav-links").appendChild(navLink);
navLink.addEventListener("click", (e) => { e.preventDefault(); showTickets(); });

async function showTickets() {
  if (!currentUser) {
    notify("Войдите в аккаунт, чтобы увидеть свои билеты.");
    closeRealBooking();
    showAuth("login");
    return;
  }
  const close = el("button", { className: "close-modal", type: "button", textContent: "×" });
  close.setAttribute("aria-label", "Закрыть");
  close.addEventListener("click", closeRealBooking);
  const list = el("div", { className: "tickets" }, el("div", { className: "demo-note", textContent: "Загружаем билеты…" }));
  const section = el("section", { className: "booking-modal real-booking" },
    close, el("div", { className: "modal-eyebrow", textContent: currentUser.role === "admin" ? "ЗИМНИЙ КИНОВЕЧЕР · ВСЕ БИЛЕТЫ" : "ЗИМНИЙ КИНОВЕЧЕР · МОИ БИЛЕТЫ" }),
    el("h2", { textContent: "Мои билеты" }), list);
  section.setAttribute("role", "dialog");
  section.setAttribute("aria-modal", "true");
  bBackdrop.replaceChildren(section);
  bBackdrop.classList.add("open");
  bBackdrop.setAttribute("aria-hidden", "false");
  loadTickets(list);
}

async function loadTickets(box) {
  try {
    const items = await api("/bookings", { auth: true });
    if (!items.length) {
      box.replaceChildren(el("p", { className: "demo-note", textContent: "У вас пока нет билетов. Выберите фильм и забронируйте места." }));
      return;
    }
    items.sort((a, b) => new Date(a.session.startsAt) - new Date(b.session.startsAt));
    box.replaceChildren(...items.map((b) => ticketCard(b, box)));
  } catch (err) {
    box.replaceChildren(el("div", { className: "auth-error", textContent: err.message }));
  }
}

function ticketCard(b, box) {
  const past = new Date(b.session.startsAt) <= new Date();
  const info = el("div", { className: "ticket-info" },
    el("div", { className: "ticket-title", textContent: b.session.movie.title }),
    el("div", { className: "ticket-meta", textContent: `${b.session.hall.name} · ${fmtSession(b.session)}` }),
    el("div", { className: "ticket-meta", textContent: `Билет № ${b.id}${past ? " · сеанс прошёл" : ""}` }));
  const seat = el("div", { className: "ticket-seat" }, el("span", { textContent: "МЕСТО" }), el("strong", { textContent: String(b.seatNumber) }));
  const parts = [info, seat];
  if (!past) {
    const cancel = el("button", { className: "time-chip", type: "button", textContent: "Отменить" });
    cancel.addEventListener("click", async () => {
      cancel.disabled = true;
      try { await api(`/bookings/${b.id}`, { method: "DELETE", auth: true }); notify("Бронирование отменено."); }
      catch (err) { notify(err.message); }
      loadTickets(box);
    });
    parts.push(cancel);
  }
  return el("div", { className: `ticket${past ? " ticket-past" : ""}` }, ...parts);
}
