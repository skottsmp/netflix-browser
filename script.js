
const intro = document.getElementById("intro");
const loading = document.getElementById("loading");
const profiles = document.getElementById("profiles");
const app = document.getElementById("app");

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

// Dacă browserul nu permite redarea automată
intro.play().catch(() => {
  intro.addEventListener("click", () => intro.play(), { once: true });
});

const player = document.getElementById("player");
const moviePlayer = document.getElementById("moviePlayer");
const movieTitle = document.getElementById("movieTitle");

let movies = [];

async function loadMovies() {
  const containers = [
    document.getElementById("trendingMovies"),
    document.getElementById("popularMovies"),
    document.getElementById("moreMovies")
  ];

  try {
    const query = encodeURIComponent(
      'mediatype:movies AND (licenseurl:"http://creativecommons.org/publicdomain/mark/1.0/" OR licenseurl:"https://creativecommons.org/publicdomain/zero/1.0/")'
    );

    const response = await fetch(
      `https://archive.org/advancedsearch.php?q=${query}&fl[]=identifier,title,year&rows=30&page=1&output=json`
    );

    if (!response.ok) throw new Error("Movie search failed");

    const data = await response.json();
    const results = data.response?.docs || [];

    const details = await Promise.all(
      results.map(async item => {
        try {
          const metaResponse = await fetch(
            `https://archive.org/metadata/${encodeURIComponent(item.identifier)}`
          );

          if (!metaResponse.ok) return null;

          const metadata = await metaResponse.json();
          const files = metadata.files || [];

          const video = files.find(file =>
            file.name?.toLowerCase().endsWith(".mp4") &&
            !file.name.toLowerCase().includes("sample")
          );

          if (!video) return null;

          return {
            title: item.title || item.identifier,
            year: item.year || "",
            identifier: item.identifier,
            video: `https://archive.org/download/${encodeURIComponent(item.identifier)}/${video.name.split("/").map(encodeURIComponent).join("/")}`,
            poster: `https://archive.org/services/img/${encodeURIComponent(item.identifier)}`
          };
        } catch {
          return null;
        }
      })
    );

    movies = details.filter(Boolean);

    if (!movies.length) {
      containers.forEach(container => {
        container.innerHTML =
          '<p class="catalog-status">No playable movies found. Try again later.</p>';
      });
      return;
    }

    renderMovies(containers[0], movies.slice(0, 10));
    renderMovies(containers[1], movies.slice(10, 20));
    renderMovies(containers[2], movies.slice(20, 30));

  } catch (error) {
    console.error(error);
    containers.forEach(container => {
      container.innerHTML =
        '<p class="catalog-status">Could not load movies. Please refresh the page.</p>';
    });
  }
}

function renderMovies(container, list) {
  if (!list.length) {
    container.innerHTML = '<p class="catalog-status">No movies available here.</p>';
    return;
  }

  container.innerHTML = "";

  list.forEach(movie => {
    const index = movies.indexOf(movie);
    const card = document.createElement("div");
    card.className = "movie-card";
    card.onclick = () => openMovie(index);

    const image = document.createElement("img");
    image.src = movie.poster;
    image.alt = movie.title;
    image.loading = "lazy";

    const info = document.createElement("div");
    info.className = "movie-info";

    const title = document.createElement("h3");
    title.textContent = movie.title;

    const year = document.createElement("p");
    year.textContent = movie.year || "Movie";

    const button = document.createElement("button");
    button.textContent = "▶ PLAY";
    button.onclick = event => {
      event.stopPropagation();
      openMovie(index);
    };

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
    console.log("Playback could not start:", error);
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
  if (movies.length) openMovie(0);
}

function showInfo() {
  alert("Welcome to Netflix!");
}

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeMovie();
});

loadMovies();
