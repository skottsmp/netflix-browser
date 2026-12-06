
const intro = document.getElementById("intro");
const loading = document.getElementById("loading");
const app = document.getElementById("app");

function startNetflix() {
  loading.style.display = "none";
  app.classList.remove("hidden");
  window.scrollTo(0, 0);
}

intro.addEventListener("ended", startNetflix);

// Încearcă redarea automată cu sunet
intro.play().catch(error => {
  console.log("Browserul a blocat autoplay:", error);
});

function playTrailer() {
  alert("No trailer available yet!");
}

function showInfo() {
  alert("Welcome to Netflix Browser Demo!");
}
