
const loading = document.getElementById("loading");
const intro = document.getElementById("intro");
const profiles = document.getElementById("profiles");
const app = document.getElementById("app");

const player = document.getElementById("player");
const moviePlayer = document.getElementById("moviePlayer");
const movieTitle = document.getElementById("movieTitle");

const trendingMovies = document.getElementById("trendingMovies");
const popularMovies = document.getElementById("popularMovies");
const moreMovies = document.getElementById("moreMovies");

let movies = [];

// ------------------------------
// INTRO VIDEO
// ------------------------------

function startNetflix() {
    if (loading) loading.classList.add("hidden");
    if (profiles) profiles.classList.remove("hidden");
}

if (intro) {
    intro.addEventListener("ended", startNetflix);

    intro.addEventListener("error", startNetflix);

    intro.addEventListener("click", () => {
        intro.play().catch(() => startNetflix());
    });

    intro.play().catch(() => {
        intro.addEventListener("click", startNetflix, { once: true });
    });
} else {
    startNetflix();
}

// ------------------------------
// PROFILE
// ------------------------------

function selectProfile() {
    if (profiles) profiles.classList.add("hidden");
    if (app) app.classList.remove("hidden");

    loadMovies();
}

// ------------------------------
// DURATION
// ------------------------------

function parseDuration(value) {
    if (value === undefined || value === null) return 0;

    const text = String(value).trim();

    // Format: 1:25:30
    if (/^\d+:\d{1,2}:\d{1,2}$/.test(text)) {
        const parts = text.split(":").map(Number);
        return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }

    // Format: 85:30
    if (/^\d+:\d{1,2}$/.test(text)) {
        const parts = text.split(":").map(Number);
        return parts[0] * 60 + parts[1];
    }

    // Format: 1 hour 25 minutes
    const hours = text.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i);
    const minutes = text.match(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)\b/i);

    if (hours || minutes) {
        return (
            (hours ? Number(hours[1]) * 3600 : 0) +
            (minutes ? Number(minutes[1]) * 60 : 0)
        );
    }

    // Numeric runtime is interpreted as seconds
    const number = Number(text);
    return Number.isFinite(number) ? number : 0;
}

function formatDuration(seconds) {
    if (!seconds || seconds <= 0) return "Durată necunoscută";

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (hours > 0) {
        return `${hours}h ${minutes}min`;
    }

    return `${minutes} min`;
}

// ------------------------------
// INTERNET ARCHIVE
// ------------------------------

async function searchArchive() {
    const query =
        'mediatype:movies AND licenseurl:*publicdomain*';

    const url =
        "https://archive.org/advancedsearch.php?q=" +
        encodeURIComponent(query) +
        "&fl[]=identifier&fl[]=title&fl[]=year&rows=40&page=1&output=json";

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Nu s-a putut accesa Internet Archive.");
    }

    const data = await response.json();

    return data.response?.docs || [];
}

// ------------------------------
// GET MOVIE DETAILS
// ------------------------------

async function getMovie(item) {
    try {
        const response = await fetch(
            `https://archive.org/metadata/${encodeURIComponent(item.identifier)}`
        );

        if (!response.ok) return null;

        const data = await response.json();
        const metadata = data.metadata || {};

        const license = String(
            metadata.licenseurl || metadata.rights || ""
        ).toLowerCase();

        const isAllowed =
            license.includes("publicdomain") ||
            license.includes("public domain") ||
            license.includes("creativecommons.org/publicdomain/zero") ||
            license.includes("creativecommons.org/licenses/zero");

        if (!isAllowed) return null;

        const files = data.files || [];

        const videoFile = files
            .filter(file => {
                const name = String(file.name || "").toLowerCase();

                return (
                    name.endsWith(".mp4") &&
                    !name.includes("sample") &&
                    !name.includes("trailer") &&
                    !name.includes("preview") &&
                    !name.includes("_meta")
                );
            })
            .sort((a, b) => {
                return Number(b.size || 0) - Number(a.size || 0);
            })[0];

        if (!videoFile) return null;

        // Folosim runtime-ul din metadate, nu dimensiunea fișierului.
        const duration = parseDuration(metadata.runtime);

        const title =
            metadata.title ||
            item.title ||
            item.identifier;

        const year =
            metadata.year ||
            item.year ||
            "";

        const videoURL =
            `https://archive.org/download/${encodeURIComponent(item.identifier)}/${videoFile.name
                .split("/")
                .map(encodeURIComponent)
                .join("/")}`;

        const poster =
            `https://archive.org/services/img/${encodeURIComponent(item.identifier)}`;

        return {
            id: item.identifier,
            title,
            year,
            duration,
            videoURL,
            poster
        };
    } catch (error) {
        console.warn("Filmul nu a putut fi încărcat:", item.identifier, error);
        return null;
    }
}

// ------------------------------
// LOAD MOVIES
// ------------------------------

async function loadMovies() {
    if (!trendingMovies) return;

    trendingMovies.innerHTML = "<p>Se încarcă filmele...</p>";

    if (popularMovies) popularMovies.innerHTML = "";
    if (moreMovies) moreMovies.innerHTML = "";

    try {
        const results = await searchArchive();

        const checked = await Promise.all(
            results.map(item => getMovie(item))
        );

        // Păstrăm și filmele scurte.
        // Cele cu durată necunoscută ajung la final.
        movies = checked
            .filter(Boolean)
            .sort((a, b) => {
                return b.duration - a.duration;
            });

        if (movies.length === 0) {
            trendingMovies.innerHTML =
                "<p>Nu am găsit filme disponibile momentan.</p>";
            return;
        }

        renderMovies();
    } catch (error) {
        console.error(error);

        trendingMovies.innerHTML =
            "<p>Nu s-au putut încărca filmele. Reîncarcă pagina.</p>";
    }
}

// ------------------------------
// MOVIE CARDS
// ------------------------------

function createMovieCard(movie, index) {
    const card = document.createElement("div");
    card.className = "movie-card";

    const image = document.createElement("img");
    image.src = movie.poster;
    image.alt = movie.title;
    image.loading = "lazy";

    image.onerror = () => {
        image.style.display = "none";
    };

    const overlay = document.createElement("div");
    overlay.className = "movie-overlay";

    const title = document.createElement("h3");
    title.textContent = movie.title;

    const details = document.createElement("p");
    details.textContent = [
        movie.year,
        formatDuration(movie.duration)
    ].filter(Boolean).join(" • ");

    const button = document.createElement("button");
    button.textContent = "▶ Play";
    button.addEventListener("click", () => openMovie(index));

    overlay.appendChild(title);
    overlay.appendChild(details);
    overlay.appendChild(button);

    card.appendChild(image);
    card.appendChild(overlay);

    card.addEventListener("click", event => {
        if (event.target !== button) {
            openMovie(index);
        }
    });

    return card;
}

// ------------------------------
// RENDER CATALOG
// ------------------------------

function renderRow(container, list) {
    if (!container) return;

    container.innerHTML = "";

    list.forEach(movie => {
        const index = movies.indexOf(movie);
        container.appendChild(createMovieCard(movie, index));
    });
}

function renderMovies() {
    // Primul rând: cele mai lungi filme.
    renderRow(trendingMovies, movies.slice(0, 10));

    // Al doilea rând: următoarele filme.
    renderRow(popularMovies, movies.slice(10, 20));

    // Al treilea rând: restul filmelor, inclusiv cele scurte.
    renderRow(moreMovies, movies.slice(20));
}

// ------------------------------
// PLAYER
// ------------------------------

function openMovie(index) {
    const movie = movies[index];

    if (!movie || !player || !moviePlayer) return;

    movieTitle.textContent = movie.title;

    moviePlayer.pause();
    moviePlayer.src = movie.videoURL;
    moviePlayer.load();

    player.classList.add("active");

    moviePlayer.play().catch(error => {
        console.warn("Redarea automată nu a pornit:", error);
    });
}

function closeMovie() {
    if (!moviePlayer || !player) return;

    moviePlayer.pause();
    moviePlayer.removeAttribute("src");
    moviePlayer.load();

    player.classList.remove("active");
}

// ------------------------------
// HERO BUTTONS
// ------------------------------

function playTrailer() {
    if (movies.length > 0) {
        openMovie(0);
    } else {
        loadMovies();
    }
}

function showInfo() {
    alert(
        "Killa Cloud TV\n\nFilme disponibile direct în playerul Netflix."
    );
}

// ------------------------------
// KEYBOARD
// ------------------------------

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeMovie();
    }
});

// ------------------------------
// INITIAL LOAD
// ------------------------------

// Dacă intro-ul lipsește, afișăm profilul.
if (!intro) {
    startNetflix();
}
