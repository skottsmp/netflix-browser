const loading = document.getElementById("loading");
const intro = document.getElementById("intro");
const profiles = document.getElementById("profiles");
const app = document.getElementById("app");

const player = document.getElementById("player");
const moviePlayer = document.getElementById("moviePlayer");
const movieTitle = document.getElementById("movieTitle");
const infoModal = document.getElementById("infoModal");

const rows = {
  trending: document.getElementById("trendingMovies"),
  popular: document.getElementById("popularMovies"),
  more: document.getElementById("moreMovies")
};

let movies = [];
let movieById = new Map();

function startNetflix() {
  if (loading) loading.classList.add("hidden");
  if (profiles) profiles.classList.remove("hidden");
}

if (intro) {
  intro.addEventListener("ended", startNetflix);
  intro.addEventListener("error", startNetflix);
  const playAttempt = intro.play();
  if (playAttempt && typeof playAttempt.catch === "function") {
    playAttempt.catch(() => {
      // Some browsers block autoplay. The intro remains visible;
      // the user can start playback using the browser's video controls if needed.
      intro.controls = true;
    });
  }
} else {
  startNetflix();
}

function selectProfile() {
  if (profiles) profiles.classList.add("hidden");
  if (app) app.classList.remove("hidden");
}

function scrollToMovies() {
  document.getElementById("trending")?.scrollIntoView({ behavior: "smooth" });
}

function showInfo() {
  infoModal?.classList.add("active");
  infoModal?.setAttribute("aria-hidden", "false");
}

function closeInfo() {
  infoModal?.classList.remove("active");
  infoModal?.setAttribute("aria-hidden", "true");
}

function parseDuration(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return 0;
  const parts = value.trim().split(":").map(Number);
  if (!parts.length || parts.some(n => !Number.isFinite(n))) return 0;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

function hasOpenLicense(metadata) {
  const values = [
    metadata?.metadata?.licenseurl,
    metadata?.metadata?.rights,
    metadata?.metadata?.license
  ].filter(Boolean).join(" ").toLowerCase();

  return values.includes("publicdomain") ||
         values.includes("public domain") ||
         values.includes("creativecommons.org/publicdomain") ||
         values.includes("creativecommons.org/licenses/zero");
}

async function getMovieDetails(identifier, fallbackTitle, year) {
  try {
    const response = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`);
    if (!response.ok) return null;
    const data = await response.json();

    if (!hasOpenLicense(data)) return null;

    const files = Array.isArray(data.files) ? data.files : [];
    const videoFile = files.find(file => {
      const name = (file.name || "").toLowerCase();
      return name.endsWith(".mp4") &&
        !name.includes("sample") &&
        !name.includes("thumb") &&
        !name.includes("_meta");
    });
    if (!videoFile) return null;

    const duration = parseDuration(
      data.metadata?.runtime ||
      videoFile.length_seconds ||
      videoFile.runtime ||
      ""
    );

    return {
      identifier,
      title: data.metadata?.title || fallbackTitle || identifier,
      description: data.metadata?.description
        ? String(data.metadata.description).replace(/<[^>]*>/g, "").slice(0, 180)
        : "A movie available from the Internet Archive.",
      year: year || data.metadata?.year || "",
      duration,
      poster: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
      video: `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(videoFile.name)}`
    };
  } catch (error) {
    console.warn("Could not load movie:", identifier, error);
    return null;
  }
}

async function searchArchive(query, rowsCount = 50) {
  const url = new URL("https://archive.org/advancedsearch.php");
  url.searchParams.set("q", query);
  url.searchParams.set("fl[]", "identifier,title,year");
  url.searchParams.set("rows", String(rowsCount));
  url.searchParams.set("page", "1");
  url.searchParams.set("output", "json");
  const response = await fetch(url);
  if (!response.ok) throw new Error("Archive search failed");
  const data = await response.json();
  return data.response?.docs || [];
}

async function loadMovies() {
  const queries = [
    'mediatype:movies AND licenseurl:*publicdomain*',
    'mediatype:movies AND licenseurl:*zero*'
  ];

  try {
    const resultSets = await Promise.all(
      queries.map(query => searchArchive(query, 45).catch(() => []))
    );

    const seen = new Set();
    const candidates = resultSets.flat().filter(item => {
      if (!item.identifier || seen.has(item.identifier)) return false;
      seen.add(item.identifier);
      return true;
    });

    const checked = await Promise.all(
      candidates.map(item => getMovieDetails(item.identifier, item.title, item.year))
    );

    movies = checked.filter(Boolean);

    // Keep longer movies first when a real runtime is available.
    movies.sort((a, b) => {
      if (a.duration && b.duration) return b.duration - a.duration;
      if (a.duration) return -1;
      if (b.duration) return 1;
      return a.title.localeCompare(b.title);
    });

    movies.forEach(movie => movieById.set(movie.identifier, movie));
    renderRows();
  } catch (error) {
    console.error("Movie catalog error:", error);
    showCatalogError();
  }
}

function createMovieCard(movie) {
  const card = document.createElement("article");
  card.className = "movie-card";

  const poster = document.createElement("img");
  poster.className = "movie-poster";
  poster.src = movie.poster;
  poster.alt = movie.title;
  poster.loading = "lazy";
  poster.onerror = () => {
    poster.src = "https://placehold.co/380x570/202020/ffffff?text=Killa+Cloud";
  };

  const info = document.createElement("div");
  info.className = "movie-info";

  const title = document.createElement("h3");
  title.textContent = movie.title;

  const description = document.createElement("p");
  description.textContent = movie.description;

  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "▶ Watch movie";
  button.addEventListener("click", () => openMovie(movie.identifier));

  info.append(title, description, button);
  card.append(poster, info);
  return card;
}

function fillRow(element, list) {
  if (!element) return;
  element.replaceChildren();

  if (!list.length) {
    const empty = document.createElement("p");
    empty.className = "empty-label";
    empty.textContent = "No movies found in this row.";
    element.appendChild(empty);
    return;
  }

  list.forEach(movie => element.appendChild(createMovieCard(movie)));
}

function renderRows() {
  // Split the loaded catalog into three Netflix-style horizontal rows.
  const count = movies.length;
  const firstEnd = Math.max(1, Math.ceil(count / 3));
  const secondEnd = Math.max(firstEnd, Math.ceil((count * 2) / 3));

  fillRow(rows.trending, movies.slice(0, firstEnd));
  fillRow(rows.popular, movies.slice(firstEnd, secondEnd));
  fillRow(rows.more, movies.slice(secondEnd));

  // If the catalog is small, avoid leaving the final rows empty.
  if (count > 0 && secondEnd >= count) fillRow(rows.more, movies.slice(0, count));
  if (count > 0 && firstEnd >= count) fillRow(rows.popular, movies.slice(0, count));
}

function showCatalogError() {
  Object.values(rows).forEach(element => {
    if (!element) return;
    element.innerHTML = '<p class="empty-label">Could not load the movie catalog. Please refresh the page.</p>';
  });
}

function openMovie(identifier) {
  const movie = movieById.get(identifier);
  if (!movie || !player || !moviePlayer) return;

  movieTitle.textContent = movie.title;
  moviePlayer.src = movie.video;
  player.classList.add("active");
  player.setAttribute("aria-hidden", "false");
  moviePlayer.play().catch(() => {
    // The browser may require the user to press Play.
  });
}

function closeMovie() {
  if (!player || !moviePlayer) return;
  moviePlayer.pause();
  moviePlayer.removeAttribute("src");
  moviePlayer.load();
  player.classList.remove("active");
  player.setAttribute("aria-hidden", "true");
}

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeMovie();
    closeInfo();
  }
});

player?.addEventListener("click", event => {
  if (event.target === player) closeMovie();
});
infoModal?.addEventListener("click", event => {
  if (event.target === infoModal) closeInfo();
});

loadMovies();
