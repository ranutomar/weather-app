# Weather App

A responsive weather web app built with vanilla HTML, CSS, and JavaScript using the free [Open-Meteo](https://open-meteo.com/) API (no API key required).

## Features

- **City Search & Discovery** — Open-Meteo geocoding with debounced suggestions, in-memory LRU caching, keyboard navigation (`ArrowDown`, `ArrowUp`, `Enter`, `Escape`), `/` shortcut to focus search, clear button, country-code & population disambiguation, recent searches history, quick-pick city chips, and **Use My Location** (geolocation with reverse-geocoded city lookup).
- **Current Weather** — Temperature, daily high/low summary, feels-like, humidity, wind speed with compass direction arrow, precipitation, sunrise/sunset, max UV index with severity label, pressure (`hPa`/`inHg`), cloud cover, weather icon, local observation time, and manual **Refresh** button.
- **Next 24 Hours** — Scrollable hourly forecast strip highlighting **Now** and summarizing the peak rain chance.
- **5-Day Forecast** — Daily conditions with proportional temperature range bars, rain probability & precipitation totals, and expandable daily detail panels (max wind, UV index, precipitation, sunrise/sunset).
- **Saved Cities & Sharing** — Bookmark up to 12 cities persisted in `localStorage` with live mini temperatures/icons via batched API fetches, inline clear-all confirmation, last-city recall, and shareable forecast links (`?name=&lat=&lon=`) with a **Copy link** button.
- **°C / °F & Theme Controls** — Instant metric/imperial switching (`°C`/`km/h`/`mm`/`hPa` ↔ `°F`/`mph`/`in`/`inHg`) and **Auto / Light / Dark** theme toggle, both saved in `localStorage`.
- **Resilience & Print** — Progress indicator while fetching, retryable error messages, non-blocking offline banner with auto-refresh on reconnect, accessible live announcements, and a clean print stylesheet.

## Getting Started

Because the app uses ES modules (`<script type="module">`), serve the folder over HTTP instead of opening `index.html` directly via `file://`:

### Option 1: Python

```bash
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

### Option 2: Node.js (`npx serve`)

```bash
npx serve .
```

### Option 3: VS Code Live Server

Open this folder in VS Code and click **Go Live**.

## APIs Used

No API keys or authentication are required:

- **Geocoding API:** `https://geocoding-api.open-meteo.com/v1/search`
- **Forecast API:** `https://api.open-meteo.com/v1/forecast`
- **Reverse Geocoding (optional, for geolocation):** `https://api.bigdatacloud.net/data/reverse-geocode-client`

Weather condition codes follow the WMO standard defined in the [Open-Meteo documentation](https://open-meteo.com/en/docs#weathervariables).

## Project Structure

```text
weather-app/
├── index.html        # Semantic HTML markup and landmarks
├── styles.css        # Design tokens, layered modern CSS, themes, and mobile layout
├── weather-codes.js  # WMO weather code labels, theme keys, and inline SVG icons
├── app.js            # Search, Open-Meteo fetching, saved cities, and °C/°F toggle
├── .gitignore        # Common OS and temp file ignores
└── README.md         # Project documentation
```
