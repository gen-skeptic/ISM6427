const DEFAULT = {
  name: "Boynton Beach, Florida", lat: 26.5318, lon: -80.0905,
  // Beach card uses Ocean Ridge, the beach on the barrier island east of Boynton
  beach: { name: "Ocean Ridge", lat: 26.5276, lon: -80.0481 },
};

// WMO weather codes -> [description, icon]
const CODES = {
  0: ["Clear sky", "sun"], 1: ["Mainly clear", "sun"], 2: ["Partly cloudy", "partly"], 3: ["Overcast", "cloud"],
  45: ["Fog", "fog"], 48: ["Rime fog", "fog"],
  51: ["Light drizzle", "drizzle"], 53: ["Drizzle", "drizzle"], 55: ["Heavy drizzle", "rain"],
  56: ["Freezing drizzle", "rain"], 57: ["Freezing drizzle", "rain"],
  61: ["Light rain", "drizzle"], 63: ["Rain", "rain"], 65: ["Heavy rain", "rain"],
  66: ["Freezing rain", "rain"], 67: ["Freezing rain", "rain"],
  71: ["Light snow", "snow"], 73: ["Snow", "snow"], 75: ["Heavy snow", "snow"], 77: ["Snow grains", "snow"],
  80: ["Rain showers", "drizzle"], 81: ["Rain showers", "rain"], 82: ["Violent showers", "storm"],
  85: ["Snow showers", "snow"], 86: ["Snow showers", "snow"],
  95: ["Thunderstorm", "storm"], 96: ["Thunderstorm, hail", "storm"], 99: ["Thunderstorm, hail", "storm"],
};
const NIGHT_ICONS = { 0: "moon", 1: "moon", 2: "cloud" };

// Line icons on a 24px grid, drawn with the text color
const CLOUD = '<path d="M7 15.5a3.8 3.8 0 0 1 .3-7.6 5.2 5.2 0 0 1 10 1.4 3.2 3.2 0 0 1-.3 6.2z"/>';
const ICONS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  partly: '<path d="M8 3v1.5M3.5 4.8l1 1M2 9.5h1.5M12.5 4.8l-1 1M4.9 11.4a3.4 3.4 0 1 1 6-3.2"/><path d="M9 19.5a3.3 3.3 0 0 1 .2-6.6 4.6 4.6 0 0 1 8.9 1.2 2.8 2.8 0 0 1-.2 5.4z"/>',
  cloud: '<path d="M7 18a4.2 4.2 0 0 1 .3-8.4 5.7 5.7 0 0 1 11 1.5A3.5 3.5 0 0 1 18 18z"/>',
  fog: CLOUD + '<path d="M5 18.5h14M8 21.5h8"/>',
  drizzle: CLOUD + '<path d="M9 18.5l-.6 1.8M14.5 18.5l-.6 1.8"/>',
  rain: CLOUD + '<path d="M8 18l-1.2 3.5M12.5 18l-1.2 3.5M17 18l-1.2 3.5"/>',
  snow: CLOUD + '<path d="M8 19v.01M12 18.5v.01M16 19v.01M10 21.5v.01M14 21.5v.01"/>',
  storm: CLOUD + '<path d="M12.5 13l-2.5 4h3.5l-2 4.5"/>',
  unknown: '<path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 17.5v.01"/>',
};
const svg = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
const code = (c, isDay = 1) => {
  const [desc, icon] = CODES[c] || ["Unknown", "unknown"];
  return [desc, svg((!isDay && NIGHT_ICONS[c]) || icon)];
};
const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const $ = (id) => document.getElementById(id);
const esc = (s = "") => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const fmtTime = (iso) => {
  const h = Number(iso.slice(11, 13));
  return `${h % 12 || 12}:${iso.slice(14, 16)}${h < 12 ? "am" : "pm"}`;
};

// Ignore responses from a previous location if the user switched mid-load
let seq = 0;

async function loadWeather(place) {
  const { name, lat, lon } = place;
  const id = ++seq;
  $("place").textContent = name;
  loadAlerts(place, id);
  const beach = place.beach ?? place;
  $("beach-title").textContent = place.beach ? `Beach · ${place.beach.name}` : "Beach";
  loadMarine(beach, id);
  loadAir(place, id);
  setRadar(place);
  $("desc").textContent = "Loading…";
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,weather_code,is_day," +
      "wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,cloud_cover",
    hourly: "temperature_2m,weather_code,uv_index,precipitation_probability,is_day,visibility," +
      "wind_speed_10m,wind_direction_10m",
    minutely_15: "precipitation",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,daylight_duration," +
      "wind_speed_10m_max,wind_direction_10m_dominant",
    temperature_unit: "fahrenheit",
    wind_speed_unit: "mph",
    precipitation_unit: "inch",
    timezone: "auto",
    forecast_days: 7,
  });
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    if (id !== seq) return;
    render(data);
    loadTides(place.beach ?? place, data.timezone, id);
  } catch (err) {
    if (id === seq) $("desc").textContent = "Couldn't load weather. Try again.";
  }
}

function render(d) {
  const c = d.current;
  const [desc, icon] = code(c.weather_code, c.is_day);
  $("desc").textContent = desc;
  $("icon").innerHTML = icon;
  $("temp").textContent = `${Math.round(c.temperature_2m)}°`;
  $("feels").textContent = `${Math.round(c.apparent_temperature)}°`;
  $("humidity").textContent = `${c.relative_humidity_2m}%`;
  $("dew").textContent = `${Math.round(c.dew_point_2m)}°`;
  $("wind").textContent = `${Math.round(c.wind_speed_10m)} mph ${COMPASS[Math.round(c.wind_direction_10m / 45) % 8]}`;
  // Arrow points where the wind is blowing to (direction is where it comes from)
  $("wind-arrow").style.transform = `rotate(${c.wind_direction_10m}deg)`;
  $("gusts").textContent = `${Math.round(c.wind_gusts_10m)} mph`;
  $("pressure").textContent = `${(c.pressure_msl * 0.02953).toFixed(2)} inHg`;
  $("precip").textContent = `${(d.daily.precipitation_sum[0] ?? 0).toFixed(2)} in`;

  // Rain in the next 2 hours, from 15-minute data — handy for Florida pop-up storms
  const m = d.minutely_15;
  const soon = m.time.map((t, i) => [t, m.precipitation[i]])
    .filter(([t]) => t >= c.time.slice(0, 16)).slice(0, 8);
  const wet = soon.findIndex(([, p]) => p > 0);
  $("nowcast").textContent = !soon.length ? "" : wet === -1 ? "No rain expected in the next 2 hours"
    : wet === 0 ? "Rain now" : `Rain likely in ~${wet * 15} min`;

  // Next 12 hours, starting at the current hour (times are in the location's timezone)
  const start = Math.max(0, d.hourly.time.findIndex((t) => t >= c.time.slice(0, 13)));
  // First column holds the row headers and stays pinned while scrolling
  const headers = `<div class="hour labels"><span>Time</span><span>Sky</span><span>Temp</span>
    <span>Rain</span><span>Wind mph</span></div>`;
  $("hourly").innerHTML = headers + d.hourly.time.slice(start, start + 12).map((t, i) => {
    const h = Number(t.slice(11, 13));
    const label = i === 0 ? "Now" : `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;
    const dir = d.hourly.wind_direction_10m[start + i];
    const [sky, icon] = code(d.hourly.weather_code[start + i], d.hourly.is_day[start + i]);
    return `<div class="hour"><span class="muted">${label}</span>
      <span class="i" role="img" aria-label="${sky}" title="${sky}">${icon}</span>
      <b>${Math.round(d.hourly.temperature_2m[start + i])}°</b>
      <span class="pop">${d.hourly.precipitation_probability[start + i] ?? 0}%</span>
      <span class="hwind"><span class="arrow" aria-hidden="true" style="transform: rotate(${dir}deg)">↓</span>
        ${Math.round(d.hourly.wind_speed_10m[start + i])} <small>${COMPASS[Math.round(dir / 45) % 8]}</small></span></div>`;
  }).join("");

  // Visibility comes back in feet with imperial units, meters otherwise
  const vis = d.hourly.visibility[start];
  const miles = vis / (d.hourly_units.visibility === "ft" ? 5280 : 1609.34);
  $("vis").textContent = vis == null ? "--" : `${miles >= 10 ? "10+" : miles.toFixed(1)} mi · ${c.cloud_cover}%`;

  const uv = d.hourly.uv_index[start];
  $("uv").textContent = uv == null ? "--" : uv.toFixed(1);
  setLevel("uv-level", uv, UV_LEVELS);

  $("sunrise").textContent = fmtTime(d.daily.sunrise[0]);
  $("sunset").textContent = fmtTime(d.daily.sunset[0]);
  const mins = Math.round(d.daily.daylight_duration[0] / 60);
  $("daylight").textContent = `${Math.floor(mins / 60)}h ${mins % 60}m`;

  const dailyHeaders = `<div class="day labels"><span>Day</span><span>Sky</span><span>Rain</span>
    <span>Wind mph</span><span class="range">Hi / Lo</span></div>`;
  $("daily").innerHTML = dailyHeaders + d.daily.time.map((t, i) => {
    const day = i === 0 ? "Today" : new Date(`${t}T12:00`).toLocaleDateString("en-US", { weekday: "short" });
    const [dDesc, dIcon] = code(d.daily.weather_code[i]);
    const dir = d.daily.wind_direction_10m_dominant[i];
    return `<div class="day"><span>${day}</span><span class="i" role="img" aria-label="${dDesc}" title="${dDesc}">${dIcon}</span>
      <span class="rain">${d.daily.precipitation_probability_max[i] ?? 0}%</span>
      <span class="dwind"><span class="arrow" aria-hidden="true" style="transform: rotate(${dir}deg)">↓</span>
        ${Math.round(d.daily.wind_speed_10m_max[i])} <small>${COMPASS[Math.round(dir / 45) % 8]}</small></span>
      <span class="range"><b>${Math.round(d.daily.temperature_2m_max[i])}°</b> <span>${Math.round(d.daily.temperature_2m_min[i])}°</span></span></div>`;
  }).join("");
}

// [upper bound, label] for color-coded scales; index maps to .lv-N classes
const UV_LEVELS = [[3, "Low"], [6, "Moderate"], [8, "High"], [11, "Very high"], [Infinity, "Extreme"]];
const AQI_LEVELS = [[51, "Good"], [101, "Moderate"], [151, "Unhealthy for sensitive groups"],
  [201, "Unhealthy"], [301, "Very unhealthy"], [Infinity, "Hazardous"]];
function setLevel(elId, value, levels) {
  const el = $(elId);
  if (value == null) { el.textContent = ""; el.className = "level"; return; }
  const i = levels.findIndex(([max]) => value < max);
  el.textContent = levels[i][1];
  el.className = `level lv-${i}`;
}

// National Weather Service alerts (US only). Each alert links to the NWS forecast
// page for this location, which lists the full statement for every active hazard.
async function loadAlerts({ lat, lon }, id) {
  const box = $("alerts");
  box.hidden = true;
  box.innerHTML = "";
  try {
    const res = await fetch(`https://api.weather.gov/alerts/active?point=${lat.toFixed(4)},${lon.toFixed(4)}`,
      { headers: { Accept: "application/geo+json" } });
    if (!res.ok) return; // outside the US, or NWS unavailable
    const { features = [] } = await res.json();
    if (id !== seq || !features.length) return;
    const link = `https://forecast.weather.gov/MapClick.php?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`;
    box.innerHTML = features.map(({ properties: a }) => {
      const sev = /extreme|severe/i.test(a.severity) ? "severe" : /moderate/i.test(a.severity) ? "moderate" : "";
      return `<a class="panel alert ${sev}" href="${link}" target="_blank" rel="noopener">
        <b>${esc(a.event)}</b>
        <span>${esc(a.headline || "")}</span>
        <small>Details on weather.gov ↗</small></a>`;
    }).join("");
    box.hidden = false;
  } catch {}
}

// Open-Meteo marine: waves, swell and water temperature. The wave model's grid is
// ~25 km, so the cell nearest a beach town is often treated as land (no waves).
// When that happens, try the neighbouring cells and use the first one with data.
const WAVE_OFFSETS = [[0, 0.25], [0, -0.25], [0.25, 0], [-0.25, 0], [0.25, 0.25], [-0.25, 0.25], [0.25, -0.25], [-0.25, -0.25]];
async function fetchMarine(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: "wave_height,wave_period,swell_wave_height,sea_surface_temperature",
    length_unit: "imperial",
    temperature_unit: "fahrenheit",
    timezone: "auto",
  });
  const res = await fetch(`https://marine-api.open-meteo.com/v1/marine?${params}`);
  if (!res.ok) return null;
  return (await res.json()).current ?? null;
}

async function loadMarine({ lat, lon }, id) {
  ["waves", "swell", "water"].forEach((k) => ($(k).textContent = "--"));
  try {
    const m = await fetchMarine(lat, lon);
    if (id !== seq || !m) return;
    if (m.sea_surface_temperature != null) $("water").textContent = `${Math.round(m.sea_surface_temperature)}°`;

    let w = m;
    if (w.wave_height == null) {
      const nearby = await Promise.all(WAVE_OFFSETS.map(([dLat, dLon]) =>
        fetchMarine(lat + dLat, lon + dLon).catch(() => null)));
      w = nearby.find((n) => n?.wave_height != null);
      if (id !== seq || !w) return;
    }
    $("waves").textContent = `${w.wave_height.toFixed(1)} ft · ${Math.round(w.wave_period)}s`;
    if (w.swell_wave_height != null) $("swell").textContent = `${w.swell_wave_height.toFixed(1)} ft`;
  } catch {}
}

// Open-Meteo air quality: US AQI, PM2.5 and ozone
async function loadAir({ lat, lon }, id) {
  ["aqi", "pm25", "ozone"].forEach((k) => ($(k).textContent = "--"));
  setLevel("aqi-level", null);
  try {
    const res = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,ozone&timezone=auto`);
    if (!res.ok) return;
    const { current: a } = await res.json();
    if (id !== seq || !a) return;
    if (a.us_aqi != null) $("aqi").textContent = Math.round(a.us_aqi);
    setLevel("aqi-level", a.us_aqi, AQI_LEVELS);
    if (a.pm2_5 != null) $("pm25").textContent = `${a.pm2_5.toFixed(1)} µg/m³`;
    if (a.ozone != null) $("ozone").textContent = `${Math.round(a.ozone)} µg/m³`;
  } catch {}
}

// NOAA tide predictions from the nearest station (within ~50 km)
// The full station list is about 2 MB and rarely changes, so only the fields used
// here are kept (about 170 KB) and reused for 30 days.
const STATIONS_KEY = "tide-stations-v1", STATIONS_TTL = 30 * 24 * 60 * 60 * 1000;
let stationsPromise;
const getStations = () => (stationsPromise ??= loadStations().catch(() => { stationsPromise = null; return []; }));
async function loadStations() {
  const unpack = (list) => list.map(([id, name, lat, lon]) => ({ id, name, lat, lon }));
  let saved;
  try { saved = JSON.parse(localStorage.getItem(STATIONS_KEY)); } catch {}
  if (saved?.list?.length && Date.now() - saved.at < STATIONS_TTL) return unpack(saved.list);
  try {
    const res = await fetch("https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json?type=tidepredictions");
    if (!res.ok) throw new Error(res.status);
    const list = (await res.json()).stations.map((s) => [s.id, s.name, s.lat, s.lng]);
    try { localStorage.setItem(STATIONS_KEY, JSON.stringify({ at: Date.now(), list })); } catch {}
    return unpack(list);
  } catch (err) {
    if (saved?.list?.length) return unpack(saved.list); // an old list beats none
    throw err;
  }
}

async function loadTides({ lat, lon }, tz, id) {
  const list = $("tides"), link = $("tide-link");
  list.innerHTML = "<li class='muted'>Loading…</li>";
  link.textContent = "";
  link.removeAttribute("href");
  const none = (msg) => { if (id === seq) list.innerHTML = `<li class='muted'>${msg}</li>`; };
  try {
    const km = (s) => {
      const x = (s.lon - lon) * Math.cos((lat * Math.PI) / 180), y = s.lat - lat;
      return Math.hypot(x, y) * 111;
    };
    const station = (await getStations()).reduce((best, s) => (!best || km(s) < km(best) ? s : best), null);
    if (!station || km(station) > 50) return none("No tide station nearby");

    // "now" and today's date in the location's timezone, matching NOAA's local-time strings
    const now = new Intl.DateTimeFormat("sv-SE", { timeZone: tz, dateStyle: "short", timeStyle: "short" }).format(new Date());
    const params = new URLSearchParams({
      product: "predictions", datum: "MLLW", station: station.id, interval: "hilo",
      begin_date: now.slice(0, 10).replaceAll("-", ""), range: 48,
      time_zone: "lst_ldt", units: "english", format: "json", application: "weather-app",
    });
    const res = await fetch(`https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?${params}`);
    const { predictions = [] } = await res.json();
    if (id !== seq) return;
    const next = predictions.filter((p) => p.t >= now).slice(0, 4);
    if (!next.length) return none("No tide data");
    link.textContent = `· ${station.name} ↗`;
    link.href = `https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=${station.id}`;
    list.innerHTML = next.map((p) => {
      const day = p.t.slice(0, 10) === now.slice(0, 10) ? "" : "tmrw ";
      return `<li><span>${p.type === "H" ? "High" : "Low"} · ${day}${fmtTime(p.t.replace(" ", "T"))}</span><b>${Number(p.v).toFixed(1)} ft</b></li>`;
    }).join("");
  } catch {
    none("Tides unavailable");
  }
}

// Windy radar embed, centered on the location
function setRadar({ lat, lon }) {
  const params = new URLSearchParams({
    lat, lon, detailLat: lat, detailLon: lon, zoom: 8, level: "surface",
    overlay: "radar", product: "radar", marker: "true", calendar: "now",
    type: "map", location: "coordinates", metricWind: "mph", metricTemp: "°F", radarRange: "-1",
  });
  $("radar").src = `https://embed.windy.com/embed2.html?${params}`;
}

// City search via Open-Meteo geocoding
const results = $("results");
$("search").addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = $("query").value.trim();
  if (!q) return;
  results.innerHTML = "<li class='muted'>Searching…</li>";
  results.hidden = false;
  try {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=en`);
    const { results: places = [] } = await res.json();
    if (!places.length) { results.innerHTML = "<li class='muted'>No matches</li>"; return; }
    results.innerHTML = "";
    places.forEach((p) => {
      const li = document.createElement("li"), button = document.createElement("button");
      const region = [p.admin1, p.country].filter(Boolean).join(", ");
      button.type = "button";
      button.innerHTML = `${esc(p.name)} <small>${esc(region)}</small>`;
      button.onclick = () => {
        results.hidden = true;
        $("query").value = "";
        loadWeather({ name: [p.name, p.admin1 || p.country].filter(Boolean).join(", "), lat: p.latitude, lon: p.longitude });
      };
      li.append(button);
      results.append(li);
    });
  } catch {
    results.innerHTML = "<li class='muted'>Search failed</li>";
  }
});
document.addEventListener("click", (e) => { if (!$("search").contains(e.target)) results.hidden = true; });
$("search").addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !results.hidden) { results.hidden = true; $("query").focus(); }
});

// Theme switch: light / dark / system (theme.js picks the matching palette)
const themeButtons = document.querySelectorAll("[data-theme-option]");
function setTheme(theme) {
  applyTheme(theme);
  themeButtons.forEach((b) => b.setAttribute("aria-pressed", b.dataset.themeOption === theme));
  try { localStorage.setItem("theme", theme); } catch {}
}
themeButtons.forEach((b) => b.addEventListener("click", () => setTheme(b.dataset.themeOption)));
setTheme(themeChoice);

loadWeather(DEFAULT);

// Service worker: makes the app installable and keeps last data available offline
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
