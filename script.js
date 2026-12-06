
const loading = document.getElementById("loading");
const intro = document.getElementById("intro");
const profiles = document.getElementById("profiles");
const app = document.getElementById("app");

const player = document.getElementById("player");
const youtubePlayer = document.getElementById("youtubePlayer");
const movieTitle = document.getElementById("movieTitle");

const movieGrid = document.getElementById("movieGrid");

const musicGrid = document.getElementById("musicGrid");
const musicPlayer = document.getElementById("musicPlayer");
const musicNowPlaying = document.getElementById("musicNowPlaying");

// ============================================
// MOVIE CATALOG
// Verified full-movie uploads from FilmRise Movies
// ============================================

const movies = [
    {
        title: "The Family Holiday",
        description: "A family comedy about an unexpected inheritance.",
        year: "Full movie",
        videoId: "tdPYVVpFIHs",
        poster: "https://img.youtube.com/vi/tdPYVVpFIHs/hqdefault.jpg"
    },
    {
        title: "Mee-Shee: The Water Giant",
        description: "A family fantasy adventure about a mysterious water giant.",
        year: "Full movie",
        videoId: "jAYtNYu5pp4",
        poster: "https://img.youtube.com/vi/jAYtNYu5pp4/hqdefault.jpg"
    }
];

// ============================================
// MUSIC CATALOG
// Add more tracks when you have authorized audio URLs.
// ============================================

const music = [
    {
        title: "Nightcore - Grateful",
        artist: "Nightcore",
        audio: "https://ia903109.us.archive.org/19/items/nightcore-grateful-lyrics/Nightcore%20-%20Grateful%20%28Lyrics%29.ia.mp4",
        cover: "https://archive.org/services/img/nightcore-grateful-lyrics"
    }
];

// ============================================
// INTRO
// ============================================

function startNetflix() {
    if (loading) loading.classList.add("hidden");
    if (profiles) profiles.classList.remove("hidden");
}

if (intro) {
    intro.addEventListener("ended", startNetflix);
    intro.addEventListener("error", startNetflix);

    const skipButton = document.getElementById("skipIntro");
    if (skipButton) {
        skipButton.addEventListener("click", startNetflix);
    }

    intro.play().catch(() => {
        // If autoplay is blocked, user can skip the intro.
    });
} else {
    startNetflix();
}

// ============================================
// PROFILE
// ============================================

function selectProfile() {
    if (profiles) profiles.classList.add("hidden");
    if (app) app.classList.remove("hidden");
}

// ============================================
// MOVIES
// ============================================

function renderMovies() {
    if (!movieGrid) return;

    movieGrid.innerHTML = "";

    movies.forEach((movie, index) => {
        const card = document.createElement("article");
        card.className = "movie-card";

        const poster = document.createElement("img");
        poster.className = "movie-poster";
        poster.src = movie.poster;
        poster.alt = movie.title;
        poster.loading = "lazy";

        const info = document.createElement("div");
        info.className = "movie-info";

        const title = document.createElement("h3");
        title.textContent = movie.title;

        const description = document.createElement("p");
        description.textContent = movie.description;

        const button = document.createElement("button");
        button.textContent = "▶ Watch movie";
        button.addEventListener("click", () => openMovie(index));

        info.append(title, description, button);
        card.append(poster, info);
        movieGrid.appendChild(card);
    });
}

function openMovie(index) {
    const movie = movies[index];
    if (!movie) return;

    movieTitle.textContent = movie.title;

    // Official YouTube embedded player.
    youtubePlayer.src =
        "https://www.youtube-nocookie.com/embed/" +
        encodeURIComponent(movie.videoId) +
        "?autoplay=1&rel=0";

    player.classList.add("active");
}

function closeMovie() {
    player.classList.remove("active");
    youtubePlayer.src = "";
}

function scrollToMovies() {
    document.getElementById("movies")?.scrollIntoView({
        behavior: "smooth"
    });
}

// ============================================
// MUSIC
// ============================================

function renderMusic() {
    if (!musicGrid) return;

    musicGrid.innerHTML = "";

    music.forEach((track, index) => {
        const card = document.createElement("article");
        card.className = "music-card";

        const cover = document.createElement("img");
        cover.className = "music-cover";
        cover.src = track.cover;
        cover.alt = track.title;
        cover.loading = "lazy";

        const title = document.createElement("h3");
        title.textContent = track.title;

        const artist = document.createElement("p");
        artist.textContent = track.artist;

        const button = document.createElement("button");
        button.textContent = "▶ Play";
        button.addEventListener("click", () => playMusic(index));

        card.append(cover, title, artist, button);
        musicGrid.appendChild(card);
    });
}

function playMusic(index) {
    const track = music[index];
    if (!track || !musicPlayer) return;

    musicNowPlaying.textContent = "NOW PLAYING: " + track.title;

    musicPlayer.src = track.audio;
    musicPlayer.load();

    musicPlayer.play().catch(() => {
        musicNowPlaying.textContent =
            "This audio file could not be played.";
    });
}

// ============================================
// KEYBOARD
// ============================================

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeMovie();
    }
});

// ============================================
// START
// ============================================

renderMovies();
renderMusic();
