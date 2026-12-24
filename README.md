# Weather App

A responsive weather web app built with vanilla HTML, CSS, and JavaScript using the free [Open-Meteo](https://open-meteo.com/) API (no API key required).

## Features

- **City Search with Autocomplete** — Search any city using Open-Meteo's geocoding API with debounced suggestions and keyboard navigation (`ArrowDown`, `ArrowUp`, `Enter`, `Escape`).
- **Current Weather** — Displays temperature, feels-like temperature, humidity, wind speed, precipitation, weather condition icon, and local observation time.
- **5-Day Forecast** — Shows daily high/low temperatures, weather conditions, icons, and precipitation probability.
- **Saved Cities** — Bookmark cities to quickly switch between them, persisted in `localStorage` along with the last viewed location (up to 12 saved cities).
- **°C / °F Toggle** — Switches immediately between metric (`°C`, `km/h`, `mm`) and imperial (`°F`, `mph`, `in`) units and remembers your choice in `localStorage`.
- **Loading & Error States** — Clear progress indicator while fetching, plus actionable error messages with a **Try again** button for empty input, unknown cities, or network failures.
- **Responsive & Accessible** — Mobile-first layout with container queries, automatic light/dark mode support, dynamic weather-tinted backgrounds, semantic landmarks, keyboard-friendly controls, and screen-reader status announcements.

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
