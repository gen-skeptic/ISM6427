# >_ Weather

A simple static weather app using the [Open-Meteo API](https://open-meteo.com/) (no API key needed).
Defaults to Boynton Beach, Florida; search any city from the top bar.

Styled with the Dautel Design System (`dautel.css`): Catppuccin Mocha and Latte, Manrope and
JetBrains Mono, served from this site. The page itself only talks to the weather services in the footer.

## >_ Deploy
Static site — no build step. On Netlify, point it at this repo; `netlify.toml` publishes the repo root.
Locally, serve the folder (for example `python3 -m http.server`) and open it in a browser.
