const loginScreen = document.querySelector("#loginScreen");
const loginForm = document.querySelector("#loginForm");
const usernameInput = document.querySelector("#username");
const passwordInput = document.querySelector("#password");
const loginError = document.querySelector("#loginError");
const showPasswordButton = document.querySelector("#showPassword");
const logoutButton = document.querySelector("#logoutButton");
const siteContent = document.querySelector("#siteContent");
const LOGIN_USER = "RandJ";
const LOGIN_PASSWORD = "051826";
const AUTH_KEY = "rj-wedding-authenticated";

function unlockSite() {
  sessionStorage.setItem(AUTH_KEY, "yes");
  document.body.classList.remove("locked");
  document.body.classList.add("unlocked");
  loginScreen.classList.add("hidden-login");
  siteContent.setAttribute("aria-hidden", "false");
}

function lockSite() {
  sessionStorage.removeItem(AUTH_KEY);
  document.body.classList.add("locked");
  document.body.classList.remove("unlocked");
  loginScreen.classList.remove("hidden-login");
  siteContent.setAttribute("aria-hidden", "true");
  passwordInput.value = "";
  usernameInput.focus();
}

loginForm.addEventListener("submit", event => {
  event.preventDefault();
  const valid = usernameInput.value.trim() === LOGIN_USER && passwordInput.value === LOGIN_PASSWORD;
  if (!valid) {
    loginError.textContent = "Incorrect username or password.";
    passwordInput.value = "";
    passwordInput.focus();
    return;
  }
  loginError.textContent = "";
  unlockSite();
});

showPasswordButton.addEventListener("click", () => {
  const showing = passwordInput.type === "text";
  passwordInput.type = showing ? "password" : "text";
  showPasswordButton.textContent = showing ? "Show" : "Hide";
});

logoutButton.addEventListener("click", lockSite);

if (sessionStorage.getItem(AUTH_KEY) === "yes") unlockSite();
else window.setTimeout(() => usernameInput.focus(), 80);

const PHOTO_COUNT = 70;
const WEDDING_DATE = new Date("2026-05-18T14:00:00+08:00");
const STORAGE = {
  order: "rj-wedding-photo-order-v2",
  favorites: "rj-wedding-favorites-v2",
  cover: "rj-wedding-cover-v2"
};

const gallery = document.querySelector("#galleryGrid");
const organizeButton = document.querySelector("#organizeButton");
const resetButton = document.querySelector("#resetButton");
const favoritesButton = document.querySelector("#favoritesButton");
const organizerNote = document.querySelector("#organizerNote");
const emptyState = document.querySelector("#emptyState");
const musicButton = document.querySelector("#musicButton");
const musicText = document.querySelector("#musicText");
const song = document.querySelector("#weddingSong");
const marriedFor = document.querySelector("#marriedFor");
const lightbox = document.querySelector("#lightbox");
const lightboxImage = document.querySelector("#lightboxImage");
const lightboxCaption = document.querySelector("#lightboxCaption");
const lightboxClose = document.querySelector("#lightboxClose");
const lightboxPrevious = document.querySelector("#lightboxPrevious");
const lightboxNext = document.querySelector("#lightboxNext");

const defaultOrder = Array.from({ length: PHOTO_COUNT }, (_, index) => index + 1);
let order = readArray(STORAGE.order, defaultOrder);
let favorites = new Set(readArray(STORAGE.favorites, []));
let coverPhoto = Number(localStorage.getItem(STORAGE.cover)) || 1;
let organizing = false;
let favoritesOnly = false;
let activePhoto = 1;
let draggedPhoto = null;

function readArray(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : [...fallback];
  } catch {
    return [...fallback];
  }
}

function photoPath(number) {
  return `assets/photos/photo-${String(number).padStart(2, "0")}.jpg`;
}

function saveState() {
  localStorage.setItem(STORAGE.order, JSON.stringify(order));
  localStorage.setItem(STORAGE.favorites, JSON.stringify([...favorites]));
  localStorage.setItem(STORAGE.cover, String(coverPhoto));
}

function visiblePhotos() {
  return favoritesOnly ? order.filter(number => favorites.has(number)) : order;
}

function renderGallery() {
  gallery.innerHTML = "";
  gallery.classList.toggle("organizing", organizing);
  const photos = visiblePhotos();
  emptyState.classList.toggle("hidden", photos.length !== 0);

  photos.forEach((number, position) => {
    const card = document.createElement("article");
    card.className = "photo-card";
    card.dataset.photo = number;
    card.draggable = organizing;
    card.classList.toggle("featured", coverPhoto === number);

    const openButton = document.createElement("button");
    openButton.className = "photo-open";
    openButton.type = "button";
    openButton.setAttribute("aria-label", `Open wedding photo ${number}`);
    openButton.innerHTML = `<img src="${photoPath(number)}" alt="Rosebelyn and Jan ric wedding memory ${number}" loading="lazy">`;
    openButton.addEventListener("click", () => openLightbox(number));

    const numberBadge = document.createElement("span");
    numberBadge.className = "photo-number";
    numberBadge.textContent = String(position + 1).padStart(2, "0");

    const quickFavorite = document.createElement("button");
    quickFavorite.type = "button";
    quickFavorite.className = `favorite-quick${favorites.has(number) ? " active" : ""}`;
    quickFavorite.setAttribute("aria-label", favorites.has(number) ? "Remove from favorites" : "Add to favorites");
    quickFavorite.textContent = favorites.has(number) ? "♥" : "♡";
    quickFavorite.addEventListener("click", event => {
      event.stopPropagation();
      toggleFavorite(number);
    });

    const controls = document.createElement("div");
    controls.className = "photo-controls";
    controls.innerHTML = `
      <button type="button" data-action="earlier" title="Move earlier">←</button>
      <button type="button" data-action="later" title="Move later">→</button>
      <button type="button" data-action="favorite" class="${favorites.has(number) ? "active" : ""}" title="Favorite">♥</button>
      <button type="button" data-action="cover" class="${coverPhoto === number ? "active" : ""}" title="Use as cover">★</button>
    `;
    controls.addEventListener("click", event => handleControl(event, number));

    card.addEventListener("dragstart", () => {
      draggedPhoto = number;
      card.classList.add("dragging");
    });
    card.addEventListener("dragend", () => {
      draggedPhoto = null;
      card.classList.remove("dragging");
    });
    card.addEventListener("dragover", event => event.preventDefault());
    card.addEventListener("drop", event => {
      event.preventDefault();
      if (draggedPhoto && draggedPhoto !== number) moveBefore(draggedPhoto, number);
    });

    card.append(openButton, numberBadge, quickFavorite, controls);
    gallery.appendChild(card);
  });
}

function handleControl(event, number) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "earlier") movePhoto(number, -1);
  if (action === "later") movePhoto(number, 1);
  if (action === "favorite") toggleFavorite(number);
  if (action === "cover") setCover(number);
}

function movePhoto(number, direction) {
  const index = order.indexOf(number);
  const target = index + direction;
  if (target < 0 || target >= order.length) return;
  [order[index], order[target]] = [order[target], order[index]];
  saveState();
  renderGallery();
}

function moveBefore(fromNumber, targetNumber) {
  order = order.filter(number => number !== fromNumber);
  const targetIndex = order.indexOf(targetNumber);
  order.splice(targetIndex, 0, fromNumber);
  saveState();
  renderGallery();
}

function toggleFavorite(number) {
  favorites.has(number) ? favorites.delete(number) : favorites.add(number);
  saveState();
  renderGallery();
}

function setCover(number) {
  coverPhoto = number;
  document.querySelector(".hero").style.backgroundImage = `linear-gradient(130deg, rgba(244,126,98,.93), rgba(255,184,126,.83) 48%, rgba(87,174,167,.82)), url("${photoPath(number)}")`;
  saveState();
  renderGallery();
}

organizeButton.addEventListener("click", () => {
  organizing = !organizing;
  organizeButton.textContent = organizing ? "Done organizing" : "Organize photos";
  organizeButton.classList.toggle("active", organizing);
  organizeButton.setAttribute("aria-pressed", String(organizing));
  resetButton.classList.toggle("hidden", !organizing);
  organizerNote.classList.toggle("hidden", !organizing);
  renderGallery();
});

favoritesButton.addEventListener("click", () => {
  favoritesOnly = !favoritesOnly;
  favoritesButton.textContent = favoritesOnly ? "Show all photos" : "♡ Favorites";
  favoritesButton.classList.toggle("active", favoritesOnly);
  renderGallery();
});

resetButton.addEventListener("click", () => {
  const confirmed = window.confirm("Reset the photo order, favorites, and cover photo?");
  if (!confirmed) return;
  order = [...defaultOrder];
  favorites = new Set();
  coverPhoto = 1;
  localStorage.removeItem(STORAGE.order);
  localStorage.removeItem(STORAGE.favorites);
  localStorage.removeItem(STORAGE.cover);
  document.querySelector(".hero").style.backgroundImage = "";
  renderGallery();
});

function openLightbox(number) {
  activePhoto = number;
  lightboxImage.src = photoPath(number);
  lightboxCaption.textContent = `Wedding memory ${order.indexOf(number) + 1} of ${PHOTO_COUNT}`;
  lightbox.showModal();
}

function navigateLightbox(direction) {
  const photos = visiblePhotos();
  const current = photos.indexOf(activePhoto);
  activePhoto = photos[(current + direction + photos.length) % photos.length];
  lightboxImage.src = photoPath(activePhoto);
  lightboxCaption.textContent = `Wedding memory ${photos.indexOf(activePhoto) + 1} of ${photos.length}`;
}

lightboxClose.addEventListener("click", () => lightbox.close());
lightboxPrevious.addEventListener("click", () => navigateLightbox(-1));
lightboxNext.addEventListener("click", () => navigateLightbox(1));
lightbox.addEventListener("click", event => {
  if (event.target === lightbox) lightbox.close();
});
document.addEventListener("keydown", event => {
  if (!lightbox.open) return;
  if (event.key === "ArrowLeft") navigateLightbox(-1);
  if (event.key === "ArrowRight") navigateLightbox(1);
});

musicButton.addEventListener("click", async () => {
  try {
    if (song.paused) {
      await song.play();
      musicButton.classList.add("playing");
      musicButton.setAttribute("aria-pressed", "true");
      musicText.textContent = "Pause our song";
    } else {
      song.pause();
      musicButton.classList.remove("playing");
      musicButton.setAttribute("aria-pressed", "false");
      musicText.textContent = "Play our song";
    }
  } catch {
    window.alert("Add the song file as assets/music/when-i-met-you.mp3, then try again.");
  }
});

song.addEventListener("error", () => {
  musicText.textContent = "Add song file";
});

function updateMarriageCounter() {
  const now = new Date();
  let difference = now - WEDDING_DATE;
  const future = difference < 0;
  difference = Math.abs(difference);

  const days = Math.floor(difference / 86400000);
  difference %= 86400000;
  const hours = Math.floor(difference / 3600000);
  difference %= 3600000;
  const minutes = Math.floor(difference / 60000);
  difference %= 60000;
  const seconds = Math.floor(difference / 1000);

  marriedFor.classList.add("timer-digits");
  marriedFor.textContent = future
    ? `${days.toLocaleString()} days, ${hours} hours, ${minutes} minutes, ${seconds} seconds until forever`
    : `${days.toLocaleString()} days, ${hours} hours, ${minutes} minutes, ${seconds} seconds`;
}

setCover(coverPhoto);
updateMarriageCounter();
setInterval(updateMarriageCounter, 1000);
