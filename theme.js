// Light, Dark or System becomes a Dautel theme: Latte or Mocha. Loaded in <head>
// so the page never paints in the wrong one.
const lightScheme = matchMedia("(prefers-color-scheme: light)");
let themeChoice = "system";
try { themeChoice = localStorage.getItem("theme") || "system"; } catch {}
function applyTheme(choice = themeChoice) {
  themeChoice = choice;
  const light = choice === "light" || (choice === "system" && lightScheme.matches);
  document.documentElement.dataset.theme = light ? "latte" : "mocha";
  document.querySelector('meta[name="theme-color"]').content = light ? "#eff1f5" : "#1e1e2e";
}
lightScheme.addEventListener("change", () => applyTheme());
applyTheme();
