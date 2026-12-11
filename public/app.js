const snowLayer = document.querySelector(".snow-layer");
const snowCount = window.matchMedia("(max-width: 700px)").matches ? 38 : 68;

for (let i = 0; i < snowCount; i++) {
  const flake = document.createElement("span");
  flake.className = "snowflake";
  flake.textContent = Math.random() > 0.82 ? "✦" : "•";
  flake.style.left = `${Math.random() * 100}%`;
  flake.style.opacity = `${0.25 + Math.random() * 0.65}`;
  flake.style.fontSize = `${3 + Math.random() * 7}px`;
  flake.style.animationDuration = `${9 + Math.random() * 17}s`;
  flake.style.animationDelay = `${-Math.random() * 24}s`;
  flake.style.setProperty("--drift", `${-55 + Math.random() * 110}px`);
  snowLayer.appendChild(flake);
}

const modal = document.getElementById("bookingModal");
const seatMap = document.getElementById("seatMap");
const selectedCount = document.getElementById("selectedCount");
const totalPrice = document.getElementById("totalPrice");
const confirmButton = document.getElementById("confirmBooking");
const modalMovie = document.getElementById("modalMovie");
const toast = document.getElementById("toast");
const pricePerSeat = 2500;
let selectedSeats = [];

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2600);
}

function updateSummary() {
  selectedCount.textContent = selectedSeats.length;
  totalPrice.textContent = `${(selectedSeats.length * pricePerSeat).toLocaleString("ru-RU")} ₸`;
  confirmButton.disabled = selectedSeats.length === 0;
}

function createSeats() {
  seatMap.innerHTML = "";
  selectedSeats = [];
  const occupied = new Set([3, 6, 11, 18, 23, 29, 34, 42, 47, 54]);
  for (let i = 1; i <= 56; i++) {
    const seat = document.createElement("button");
    seat.className = "seat";
    seat.type = "button";
    seat.textContent = i;
    seat.setAttribute("aria-label", `Место ${i}`);
    if (occupied.has(i)) {
      seat.classList.add("taken");
      seat.disabled = true;
    } else {
      seat.addEventListener("click", () => {
        seat.classList.toggle("chosen");
        if (selectedSeats.includes(i)) selectedSeats = selectedSeats.filter(n => n !== i);
        else selectedSeats.push(i);
        selectedSeats.sort((a, b) => a - b);
        updateSummary();
      });
    }
    seatMap.appendChild(seat);
  }
  updateSummary();
}

function openBooking(movie) {
  modalMovie.textContent = movie;
  createSeats();
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
}
function closeBooking() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
}

document.querySelectorAll(".movie-button").forEach(button => {
  button.addEventListener("click", () => openBooking(button.dataset.movie));
});
document.getElementById("closeModal").addEventListener("click", closeBooking);
modal.addEventListener("click", event => { if (event.target === modal) closeBooking(); });
document.addEventListener("keydown", event => { if (event.key === "Escape") closeBooking(); });

document.querySelectorAll(".time-chip").forEach(chip => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".time-chip").forEach(item => item.classList.remove("selected"));
    chip.classList.add("selected");
  });
});

confirmButton.addEventListener("click", () => {
  const seats = selectedSeats.join(", ");
  showToast(`Выбраны места: ${seats}. Следующий этап — оформление бронирования.`);
  closeBooking();
});

document.getElementById("profileButton").addEventListener("click", () => {
  showToast("Регистрацию и личный кабинет подключим следующим этапом.");
});