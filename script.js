
// ============================================
// KILLA CLOUD TV - MOVIE CATALOG
// Sources: Internet Archive + Wikimedia Commons
// File: script.js
// ============================================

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
let catalogLoaded = false;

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

    intro.play().catch(() => {
        intro.addEventListener("click", () => {
            intro.play().catch(startNetflix);
        }, { once: true });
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

    if (!catalogLoaded) {
        catalogLoaded = true;
        loadMovies();
    }
}

// ============================================
// DURATION
// ============================================

function parseDuration(value) {
    if (value === undefined || value === null) return 0;

    const text = String(value).trim();

    // HH:MM:SS
    if (/^\d+:\d{1,2}:\d{1,2}$/.test(text)) {
        const p = text.split(":").map(Number);
        return p[0] * 3600 + p[1] * 60 + p[2];
    }

    // MM:SS
    if (/^\d+:\d{1,2}$/.test(text)) {
        const p = text.split(":").map(Number);
        return p[0] * 60 + p[1];
    }

    // Example: 1 h 45 min 34 s
    const h = text.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i);
    const m = text.match(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|min|m)\b/i);
    const s = text.match(/(\d+(?:\.\d+)?)\s*(?:seconds?|secs?|sec|s)\b/i);

    if (h || m || s) {
        return (
            (h ? Number(h[1]) * 3600 : 0) +
            (m ? Number(m[1]) * 60 : 0) +
            (s ? Number(s[1]) : 0)
        );
    }

    const number = Number(text);
    return Number.isFinite(number) ? number : 0;
}

function formatDuration(seconds) {
    if (!seconds || seconds <= 0) return "Durată necunoscută";

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    return hours > 0
        ? `${hours}h ${minutes}min`
        : `${minutes} min`;
}

// ============================================
// INTERNET ARCHIVE
// ============================================

async function loadInternetArchive() {
    const queries = [
        "mediatype:movies AND licenseurl:*publicdomain*",
        "mediatype:movies AND licenseurl:*creativecommons.org*"
    ];

    const allItems = [];

    for (const query of queries) {
        try {
            const url =
                "https://archive.org/advancedsearch.php?q=" +
                encodeURIComponent(query) +
                "&fl[]=identifier&fl[]=title&fl[]=year&rows=50&page=1&output=json";

            const response = await fetch(url);
            if (!response.ok) continue;

            const data = await response.json();
            allItems.push(...(data.response?.docs || []));
        } catch (error) {
            console.warn("Internet Archive:", error);
        }
    }

    const unique = [
        ...new Map(allItems.map(item => [item.identifier, item])).values()
    ];

    const results = await Promise.allSettled(
        unique.map(getArchiveMovie)
    );

    return results
        .filter(result => result.status === "fulfilled")
        .map(result => result.value)
        .filter(Boolean);
}

async function getArchiveMovie(item) {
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

        const allowed =
            license.includes("publicdomain") ||
            license.includes("public domain") ||
            license.includes("creativecommons.org/licenses/") ||
            license.includes("creativecommons.org/publicdomain/");

        if (!allowed) return null;

        const files = (data.files || [])
            .filter(file => {
                const name = String(file.name || "").toLowerCase();

                return (
                    /\.(mp4|webm|ogv|ogg)$/.test(name) &&
                    !name.includes("sample") &&
                    !name.includes("trailer") &&
                    !name.includes("preview") &&
                    !name.includes("_meta")
                );
            })
            .sort((a, b) => Number(b.size || 0) - Number(a.size || 0));

        const videoFile = files[0];
        if (!videoFile) return null;

        const title = metadata.title || item.title || item.identifier;
        const duration = parseDuration(metadata.runtime);

        return {
            id: "ia-" + item.identifier,
            title,
            year: metadata.year || item.year || "",
            duration,
            videoURL:
                `https://archive.org/download/${encodeURIComponent(item.identifier)}/` +
                videoFile.name.split("/").map(encodeURIComponent).join("/"),
            poster:
                `https://archive.org/services/img/${encodeURIComponent(item.identifier)}`,
            source: "Internet Archive",
            sourcePage: `https://archive.org/details/${encodeURIComponent(item.identifier)}`
        };
    } catch (error) {
        console.warn("Archive movie error:", item.identifier, error);
        return null;
    }
}

// ============================================
// WIKIMEDIA COMMONS
// ============================================

async function loadCommonsCategory(category) {
    try {
        const params = new URLSearchParams({
            action: "query",
            format: "json",
            origin: "*",
            generator: "categorymembers",
            gcmtitle: category,
            gcmtype: "file",
            gcmlimit: "40",
            prop: "imageinfo",
            iiprop: "url|size|extmetadata",
            iiurlwidth: "400"
        });

        const response = await fetch(
            "https://commons.wikimedia.org/w/api.php?" + params
        );

        if (!response.ok) return [];

        const data = await response.json();
        const pages = Object.values(data.query?.pages || {});

        return pages.map(page => {
            const info = page.imageinfo?.[0];
            if (!info || !info.url) return null;

            const name = page.title || "";
            const extension = name.split(".").pop().toLowerCase();

            if (!["webm", "ogv", "ogg", "mp4"].includes(extension)) {
                return null;
            }

            const meta = info.extmetadata || {};

            const license = String(
                meta.LicenseShortName?.value ||
                meta.UsageTerms?.value ||
                ""
            ).toLowerCase();

            const isAllowed =
                license.includes("public domain") ||
                license.includes("cc0") ||
                license.includes("creative commons") ||
                license.includes("cc by");

            if (!isAllowed) return null;

            const duration =
                parseDuration(meta.Duration?.value) ||
                parseDuration(meta.MediaDuration?.value);

            const cleanTitle = name
                .replace(/^File:/, "")
                .replace(/\.(webm|ogv|ogg|mp4)$/i, "")
                .replace(/_/g, " ");

            return {
                id: "commons-" + name,
                title: cleanTitle,
                year: "",
                duration,
                videoURL: info.url,
                poster: info.thumburl || "",
                source: "Wikimedia Commons",
                sourcePage: info.descriptionurl || ""
            };
        }).filter(Boolean);

    } catch (error) {
        console.warn("Wikimedia Commons:", error);
        return [];
    }
}

async function loadWikimediaCommons() {
    const categories = [
        "Category:Videos of films in the public domain",
        "Category:Films in the public domain"
    ];

    const results = await Promise.all(
        categories.map(loadCommonsCategory)
    );

    const allMovies = results.flat();

    return [
        ...new Map(allMovies.map(movie => [movie.id, movie])).values()
    ];
}

// ============================================
// LOAD BOTH SOURCES
// ============================================

async function loadMovies() {
    if (trendingMovies) {
        trendingMovies.innerHTML = "<p>Se încarcă filmele...</p>";
    }

    if (popularMovies) popularMovies.innerHTML = "";
    if (moreMovies) moreMovies.innerHTML = "";

    try {
        const [archiveMovies, commonsMovies] = await Promise.all([
            loadInternetArchive(),
            loadWikimediaCommons()
        ]);

        const combined = [
            ...archiveMovies,
            ...commonsMovies
        ];

        // Remove duplicates.
        const unique = [
            ...new Map(
                combined.map(movie => [
                    movie.title.toLowerCase().trim(),
                    movie
                ])
            ).values()
        ];

        // Longest movies first.
        movies = unique.sort((a, b) => {
            return b.duration - a.duration;
        });

        if (movies.length === 0) {
            if (trendingMovies) {
                trendingMovies.innerHTML =
                    "<p>Nu am găsit filme disponibile momentan.</p>";
            }
            return;
        }

        renderMovies();

    } catch (error) {
        console.error("Catalog error:", error);

        if (trendingMovies) {
            trendingMovies.innerHTML =
                "<p>Catalogul nu s-a putut încărca. Încearcă din nou.</p>";
        }
    }
}

// ============================================
// MOVIE CARDS
// ============================================

function createMovieCard(movie, index) {
    const card = document.createElement("div");
    card.className = "movie-card";

    const image = document.createElement("img");
    image.src = movie.poster || "";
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

    const source = document.createElement("small");
    source.textContent = movie.source;

    const button = document.createElement("button");
    button.textContent = "▶ Play";
    button.addEventListener("click", event => {
        event.stopPropagation();
        openMovie(index);
    });

    overlay.appendChild(title);
    overlay.appendChild(details);
    overlay.appendChild(source);
    overlay.appendChild(button);

    card.appendChild(image);
    card.appendChild(overlay);

    card.addEventListener("click", () => openMovie(index));

    return card;
}

// ============================================
// CATALOG ROWS
// ============================================

function renderRow(container, list) {
    if (!container) return;

    container.innerHTML = "";

    list.forEach(movie => {
        const index = movies.indexOf(movie);
        container.appendChild(createMovieCard(movie, index));
    });
}

function renderMovies() {
    // First row: longest films.
    renderRow(trendingMovies, movies.slice(0, 10));

    // Second row.
    renderRow(popularMovies, movies.slice(10, 20));

    // Third row: remaining films, including short films.
    renderRow(moreMovies, movies.slice(20));
}

// ============================================
// PLAYER
// ============================================

function openMovie(index) {
    const movie = movies[index];

    if (!movie || !player || !moviePlayer) return;

    movieTitle.textContent = movie.title;

    moviePlayer.pause();
    moviePlayer.src = movie.videoURL;
    moviePlayer.load();

    player.classList.add("active");

    moviePlayer.play().catch(error => {
        console.warn("Autoplay blocked or format unsupported:", error);
    });
}

function closeMovie() {
    if (!moviePlayer || !player) return;

    moviePlayer.pause();
    moviePlayer.removeAttribute("src");
    moviePlayer.load();

    player.classList.remove("active");
}

// ============================================
// HERO BUTTONS
// ============================================

function playTrailer() {
    if (movies.length > 0) {
        openMovie(0);
    } else {
        loadMovies();
    }
}

function showInfo() {
    alert(
        "Killa Cloud TV\n\n" +
        "Filme din Internet Archive și Wikimedia Commons."
    );
}

// ============================================
// KEYBOARD
// ============================================

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeMovie();
    }
});
