
const intro = document.getElementById("intro");
const loading = document.getElementById("loading");
const profiles = document.getElementById("profiles");
const app = document.getElementById("app");

const player = document.getElementById("player");
const moviePlayer = document.getElementById("moviePlayer");
const movieTitle = document.getElementById("movieTitle");

let movies = [];

function startNetflix() {
  loading.style.display = "none";
  profiles.classList.remove("hidden");
}

function selectProfile() {
  profiles.classList.add("hidden");
  app.classList.remove("hidden");
  window.scrollTo(0, 0);
}

intro.addEventListener("ended", startNetflix);
intro.addEventListener("error", startNetflix);

intro.play().catch(() => {
  // Unele browsere blochează autoplay-ul.
  // Utilizatorul poate porni videoclipul prin click.
  intro.addEventListener("click", () => intro.play(), { once: true });
});

function setStatus(message) {
  ["trendingMovies", "popularMovies", "moreMovies"].forEach(id => {
    const element = document.getElementById(id);
    if (element) {
      element.innerHTML = "";
      const status = document.createElement("p");
      status.className = "catalog-status";
      status.textContent = message;
      element.appendChild(status);
    }
  });
}

function getLicenseText(metadata) {
  const values = [
    metadata?.metadata?.licenseurl,
    metadata?.metadata?.rights
  ].flat();

  return values.filter(Boolean).join(" ").toLowerCase();
}

function hasAllowedLicense(metadata) {
  const license = getLicenseText(metadata);

  return license.includes("publicdomain") ||
         license.includes("public domain") ||
         license.includes("creativecommons.org/publicdomain") ||
         license.includes("creativecommons.org/licenses/zero");
}

function findMp4(files) {
  return files.find(file => {
    const name = (file.name || "").toLowerCase();
    const format = (file.format || "").toLowerCase();

    return name.endsWith(".mp4") &&
           !name.includes("sample") &&
           !name.includes("thumb") &&
           !name.includes("_meta");
  });
}

async function searchArchive(query) {
  const params = new URLSearchParams();

  params.set("q", query);
  params.append("fl[]", "identifier");
  params.append("fl[]", "title");
  params.append("fl[]", "year");
  params.append("fl[]", "licenseurl");
  params.set("rows", "40");
  params.set("output", "json");
  params.append("sort[]", "downloads desc");

  const response = await fetch(
    "https://archive.org/advancedsearch.php?" + params.toString()
  );

  if (!response.ok) {
    throw new Error("Internet Archive search HTTP " + response.status);
  }

  const data = await response.json();

  if (!data.response || !Array.isArray(data.response.docs)) {
    throw new Error("Invalid search response");
  }

  return data.response.docs;
}

async function getMovie(item) {
  try {
    const response = await fetch(
      "https://archive.org/metadata/" + encodeURIComponent(item.identifier)
    );

    if (!response.ok) return null;

    const metadata = await response.json();

    if (!metadata.files || !hasAllowedLicense(metadata)) {
      return null;
    }

    const video = findMp4(metadata.files);

    if (!video) return null;

    const encodedFile = video.name
      .split("/")
      .map(part => encodeURIComponent(part))
      .join("/");

    return {
      title: item.title || metadata.metadata?.title || item.identifier,
      year: item.year || "",
      video: `https://archive.org/download/${encodeURIComponent(item.identifier)}/${encodedFile}`,
      poster: `https://archive.org/services/img/${encodeURIComponent(item.identifier)}`
    };
  } catch (error) {
    console.warn("Could not read movie:", item.identifier, error);
    return null;
  }
}

async function loadMovies() {
  setStatus("Searching for movies...");

  try {
    // Căutăm filme cu licență public domain.
    let results = await searchArchive(
      "mediatype:movies AND licenseurl:*publicdomain*"
    );

    // Dacă nu găsim suficiente, căutăm și filme CC0.
    if (results.length < 10) {
      const cc0 = await searchArchive(
        "mediatype:movies AND licenseurl:*zero*"
      );

      results = results.concat(cc0);
    }

    // Eliminăm rezultatele duplicate.
    const unique = [
      ...new Map(results.map(item => [item.identifier, item])).values()
    ].slice(0, 35);

    const checked = await Promise.all(unique.map(getMovie));

    movies = checked.filter(Boolean);

    if (movies.length === 0) {
      setStatus("No playable public-domain MP4 movies were found. Try again later.");
      return;
    }

    renderMovies(
      document.getElementById("trendingMovies"),
      movies.slice(0, 10)
    );

    renderMovies(
      document.getElementById("popularMovies"),
      movies.slice(10, 20)
    );

    renderMovies(
      document.getElementById("moreMovies"),
      movies.slice(20, 30)
    );

  } catch (error) {
    console.error("Netflix catalog error:", error);

    setStatus(
      "Could not connect to Internet Archive. Check your connection and refresh."
    );
  }
}

function renderMovies(container, list) {
  if (!container) return;

  container.innerHTML = "";

  if (!list.length) {
    container.innerHTML =
      '<p class="catalog-status">More movies coming soon.</p>';
    return;
  }

  list.forEach(movie => {
    const index = movies.indexOf(movie);

    const card = document.createElement("div");
    card.className = "movie-card";
    card.addEventListener("click", () => openMovie(index));

    const image = document.createElement("img");
    image.src = movie.poster;
    image.alt = movie.title;
    image.loading = "lazy";

    image.onerror = () => {
      image.style.display = "none";
    };

    const info = document.createElement("div");
    info.className = "movie-info";

    const title = document.createElement("h3");
    title.textContent = movie.title;

    const year = document.createElement("p");
    year.textContent = movie.year || "Movie";

    const button = document.createElement("button");
    button.textContent = "▶ PLAY";

    button.addEventListener("click", event => {
      event.stopPropagation();
      openMovie(index);
    });

    info.append(title, year, button);
    card.append(image, info);
    container.appendChild(card);
  });
}

function openMovie(index) {
  const movie = movies[index];
  if (!movie) return;

  movieTitle.textContent = movie.title;
  moviePlayer.src = movie.video;

  player.classList.add("active");
  document.body.style.overflow = "hidden";

  moviePlayer.load();

  moviePlayer.play().catch(error => {
    console.warn("Playback error:", error);
  });
}

function closeMovie() {
  moviePlayer.pause();
  moviePlayer.removeAttribute("src");
  moviePlayer.load();

  player.classList.remove("active");
  document.body.style.overflow = "";
}

function playTrailer() {
  if (movies.length > 0) {
    openMovie(0);
  }
}

function showInfo() {
  alert("Welcome to Netflix!");
}

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeMovie();
  }
});

loadMovies();
