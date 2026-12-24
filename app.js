import { getWeatherInfo, createWeatherIcon } from "./weather-codes.js";

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const REVERSE_GEOCODING_URL = "https://api.bigdatacloud.net/data/reverse-geocode-client";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const DEFAULT_CITY = {
  id: "2643743",
  name: "London",
  admin1: "England",
  country: "United Kingdom",
  latitude: 51.50853,
  longitude: -0.12574,
};

const QUICK_PICKS = [
  { id: "1850147", name: "Tokyo", admin1: "Tokyo", country: "Japan", latitude: 35.6895, longitude: 139.69171 },
  { id: "5128581", name: "New York", admin1: "New York", country: "United States", latitude: 40.71427, longitude: -74.00597 },
  { id: "2988507", name: "Paris", admin1: "Île-de-France", country: "France", latitude: 48.85341, longitude: 2.3488 },
  { id: "2147714", name: "Sydney", admin1: "New South Wales", country: "Australia", latitude: -33.86785, longitude: 151.20732 },
  { id: "1275339", name: "Mumbai", admin1: "Maharashtra", country: "India", latitude: 19.07283, longitude: 72.88261 },
];

const STORAGE_KEYS = {
  savedCities: "weather_app_saved_cities",
  unit: "weather_app_unit",
  lastCity: "weather_app_last_city",
  recentSearches: "weather_app_recent_searches",
  theme: "weather_app_theme",
};

const THEME_MODES = ["auto", "light", "dark"];
const THEME_LABELS = { auto: "Auto", light: "Light", dark: "Dark" };

const MAX_SAVED_CITIES = 12;
const MAX_RECENT_SEARCHES = 5;
const MAX_SEARCH_CACHE = 20;
const searchCache = new Map();

function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or restricted-mode errors
  }
}

const storedUnit = readStorage(STORAGE_KEYS.unit, "C");
const storedTheme = readStorage(STORAGE_KEYS.theme, "auto");

const state = {
  unit: storedUnit === "F" ? "F" : "C",
  theme: THEME_MODES.includes(storedTheme) ? storedTheme : "auto",
  savedCities: Array.isArray(readStorage(STORAGE_KEYS.savedCities, []))
    ? readStorage(STORAGE_KEYS.savedCities, [])
    : [],
  recentSearches: Array.isArray(readStorage(STORAGE_KEYS.recentSearches, []))
    ? readStorage(STORAGE_KEYS.recentSearches, [])
    : [],
  currentCity: null,
  weatherData: null,
  selectedForecastIndex: null,
  savedWeather: {},
  lastRequestedCity: null,
  suggestions: [],
  activeSuggestionIndex: -1,
  suggestionAbort: null,
  weatherAbort: null,
  debounceTimer: null,
};

const els = {
  form: document.getElementById("search-form"),
  input: document.getElementById("city-input"),
  clearSearchBtn: document.getElementById("clear-search-btn"),
  locateBtn: document.getElementById("locate-btn"),
  submitBtn: document.getElementById("search-submit"),
  suggestions: document.getElementById("search-suggestions"),
  main: document.getElementById("weather-main"),
  offlineBanner: document.getElementById("offline-banner"),
  loadingPanel: document.getElementById("loading-panel"),
  errorPanel: document.getElementById("error-panel"),
  errorTitle: document.getElementById("error-title"),
  errorMessage: document.getElementById("error-message"),
  retryBtn: document.getElementById("retry-btn"),
  emptyPanel: document.getElementById("empty-panel"),
  currentSection: document.getElementById("current-section"),
  cityName: document.getElementById("city-name"),
  cityMeta: document.getElementById("city-meta"),
  saveCityBtn: document.getElementById("save-city-btn"),
  saveCityLabel: document.getElementById("save-city-label"),
  themeToggleBtn: document.getElementById("theme-toggle-btn"),
  themeToggleLabel: document.getElementById("theme-toggle-label"),
  unitRadios: document.querySelectorAll('input[name="unit"]'),
  savedList: document.getElementById("saved-list"),
  savedCount: document.getElementById("saved-count"),
  clearSavedBtn: document.getElementById("clear-saved-btn"),
  clearSavedConfirm: document.getElementById("clear-saved-confirm"),
  confirmClearSaved: document.getElementById("confirm-clear-saved"),
  cancelClearSaved: document.getElementById("cancel-clear-saved"),
  savedEmpty: document.getElementById("saved-empty"),
  quickPicksList: document.getElementById("quick-picks-list"),
  currentIcon: document.getElementById("current-icon"),
  currentTemp: document.getElementById("current-temp"),
  currentCondition: document.getElementById("current-condition"),
  currentHiLo: document.getElementById("current-hilo"),
  metricFeels: document.getElementById("metric-feels"),
  metricHumidity: document.getElementById("metric-humidity"),
  metricWind: document.getElementById("metric-wind"),
  metricPrecip: document.getElementById("metric-precip"),
  metricSunrise: document.getElementById("metric-sunrise"),
  metricSunset: document.getElementById("metric-sunset"),
  metricUv: document.getElementById("metric-uv"),
  metricPressure: document.getElementById("metric-pressure"),
  metricClouds: document.getElementById("metric-clouds"),
  updatedTime: document.getElementById("updated-time"),
  shareBtn: document.getElementById("share-btn"),
  shareBtnLabel: document.getElementById("share-btn-label"),
  refreshBtn: document.getElementById("refresh-btn"),
  hourlySection: document.getElementById("hourly-section"),
  hourlySummary: document.getElementById("hourly-summary"),
  hourlyList: document.getElementById("hourly-list"),
  forecastSection: document.getElementById("forecast-section"),
  forecastList: document.getElementById("forecast-list"),
  forecastDetail: document.getElementById("forecast-detail"),
  liveStatus: document.getElementById("live-status"),
};

function announce(message) {
  els.liveStatus.textContent = "";
  window.setTimeout(() => {
    els.liveStatus.textContent = message;
  }, 50);
}

function formatTemp(celsius) {
  if (typeof celsius !== "number" || Number.isNaN(celsius)) return "—";
  const value = state.unit === "F" ? (celsius * 9) / 5 + 32 : celsius;
  return `${Math.round(value)}°`;
}

const COMPASS_DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

function formatCompassDirection(degrees) {
  if (typeof degrees !== "number" || Number.isNaN(degrees)) return "";
  const idx = Math.round((((degrees % 360) + 360) % 360) / 45) % 8;
  return COMPASS_DIRS[idx];
}

function createWindArrow(degrees) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "wind-arrow");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.style.transform = `rotate(${Math.round(degrees + 180)}deg)`;
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M12 19V5m0 0-5 5m5-5 5 5");
  svg.append(path);
  return svg;
}

function formatWind(kmh) {
  if (typeof kmh !== "number" || Number.isNaN(kmh)) return "—";
  if (state.unit === "F") {
    return `${Math.round(kmh * 0.621371)} mph`;
  }
  return `${Math.round(kmh)} km/h`;
}

function formatPressure(hpa) {
  if (typeof hpa !== "number" || Number.isNaN(hpa)) return "—";
  if (state.unit === "F") {
    return `${(hpa * 0.02953).toFixed(2)} inHg`;
  }
  return `${Math.round(hpa)} hPa`;
}

function formatUvIndex(uv) {
  if (typeof uv !== "number" || Number.isNaN(uv)) return "—";
  const rounded = Math.round(uv);
  let level = "Low";
  if (uv >= 11) level = "Extreme";
  else if (uv >= 8) level = "Very high";
  else if (uv >= 6) level = "High";
  else if (uv >= 3) level = "Moderate";
  return `${rounded} · ${level}`;
}

function formatPrecip(mm) {
  if (typeof mm !== "number" || Number.isNaN(mm)) return "—";
  if (state.unit === "F") {
    return `${(mm * 0.0393701).toFixed(2)} in`;
  }
  return `${mm.toFixed(1)} mm`;
}

function formatCityMeta(city) {
  return [city.admin1, city.country].filter(Boolean).join(", ");
}

function formatCityKey(city) {
  if (city.id) return String(city.id);
  return `${Number(city.latitude).toFixed(3)},${Number(city.longitude).toFixed(3)}`;
}

function formatClockTime(isoTime) {
  if (!isoTime || !isoTime.includes("T")) return "—";
  const [, timePart = "00:00"] = isoTime.split("T");
  const [hour, minute] = timePart.split(":").map(Number);
  const utcDate = new Date(Date.UTC(2026, 0, 1, hour, minute));
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(utcDate);
}

function formatLocalTime(isoTime, timeZone) {
  if (!isoTime) return "";
  try {
    const [datePart, timePart = "00:00"] = isoTime.split("T");
    const [year, month, day] = datePart.split("-").map(Number);
    const [hour, minute] = timePart.split(":").map(Number);
    const utcDate = new Date(Date.UTC(year, month - 1, day, hour, minute));
    const formatted = new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    }).format(utcDate);
    return timeZone ? `Local time: ${formatted} (${timeZone.replaceAll("_", " ")})` : `Updated ${formatted}`;
  } catch {
    return `Updated ${isoTime.replace("T", " ")}`;
  }
}

function formatForecastDay(isoDate, index) {
  if (index === 0) return { day: "Today", date: formatShortDate(isoDate) };
  if (index === 1) return { day: "Tomorrow", date: formatShortDate(isoDate) };
  const [year, month, day] = isoDate.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: "UTC" }).format(utcDate);
  return { day: weekday, date: formatShortDate(isoDate) };
}

function formatShortDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" }).format(utcDate);
}

function setViewState(view, { title = "", message = "" } = {}) {
  const isLoading = view === "loading";
  els.main.setAttribute("aria-busy", String(isLoading));
  els.loadingPanel.hidden = !isLoading;
  els.errorPanel.hidden = view !== "error";
  els.emptyPanel.hidden = view !== "empty";
  els.currentSection.hidden = view !== "data";
  els.hourlySection.hidden = view !== "data";
  els.forecastSection.hidden = view !== "data";
  els.submitBtn.disabled = isLoading;
  els.refreshBtn.disabled = isLoading;

  if (view === "error") {
    els.errorTitle.textContent = title || "Unable to load weather";
    els.errorMessage.textContent = message || "Please try again in a moment.";
  }
}

function hideSuggestions() {
  state.suggestions = [];
  state.activeSuggestionIndex = -1;
  els.suggestions.hidden = true;
  els.suggestions.replaceChildren();
  els.input.setAttribute("aria-expanded", "false");
  els.input.removeAttribute("aria-activedescendant");
}

function recordRecentSearch(city) {
  const key = formatCityKey(city);
  const entry = {
    key,
    id: city.id || key,
    name: city.name,
    admin1: city.admin1 || "",
    country: city.country || "",
    latitude: city.latitude,
    longitude: city.longitude,
  };
  state.recentSearches = [
    entry,
    ...state.recentSearches.filter((item) => item.key !== key),
  ].slice(0, MAX_RECENT_SEARCHES);
  writeStorage(STORAGE_KEYS.recentSearches, state.recentSearches);
}

function renderSuggestions(results, headingText = "") {
  state.suggestions = results;
  state.activeSuggestionIndex = -1;
  els.suggestions.replaceChildren();

  if (!results.length) {
    hideSuggestions();
    return;
  }

  if (headingText) {
    const label = document.createElement("li");
    label.className = "suggestion-heading";
    label.setAttribute("role", "presentation");
    label.textContent = headingText;
    els.suggestions.append(label);
  }

  results.forEach((city, idx) => {
    const li = document.createElement("li");
    li.id = `suggestion-${idx}`;
    li.className = "suggestion-item";
    li.setAttribute("role", "option");
    li.setAttribute("aria-selected", "false");

    const row = document.createElement("div");
    row.className = "suggestion-row";

    const primary = document.createElement("span");
    primary.className = "suggestion-primary";
    primary.textContent = city.name;
    row.append(primary);

    if (city.countryCode) {
      const badge = document.createElement("span");
      badge.className = "suggestion-badge";
      badge.textContent = city.countryCode;
      row.append(badge);
    }

    if (typeof city.latitude === "number" && typeof city.longitude === "number") {
      li.title = `${city.name} (${city.latitude.toFixed(2)}°, ${city.longitude.toFixed(2)}°)`;
    }

    const meta = formatCityMeta(city);
    li.append(row);
    if (meta) {
      const secondary = document.createElement("span");
      secondary.className = "suggestion-secondary";
      secondary.textContent = city.population
        ? `${meta} · ${formatPopulation(city.population)}`
        : meta;
      li.append(secondary);
    }

    li.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      selectCity(city);
    });

    els.suggestions.append(li);
  });

  els.suggestions.hidden = false;
  els.input.setAttribute("aria-expanded", "true");
}

function setActiveSuggestion(index) {
  const items = els.suggestions.querySelectorAll(".suggestion-item");
  if (!items.length) return;
  const wrapped = (index + items.length) % items.length;
  state.activeSuggestionIndex = wrapped;

  items.forEach((item, idx) => {
    const isSelected = idx === wrapped;
    item.setAttribute("aria-selected", String(isSelected));
    if (isSelected) {
      els.input.setAttribute("aria-activedescendant", item.id);
      item.scrollIntoView({ block: "nearest" });
    }
  });
}

function formatPopulation(pop) {
  if (typeof pop !== "number" || pop <= 0) return "";
  if (pop >= 1_000_000) return `${(pop / 1_000_000).toFixed(1)}M`;
  if (pop >= 1_000) return `${Math.round(pop / 1_000)}k`;
  return String(pop);
}

async function fetchCities(query, signal) {
  const cacheKey = query.trim().toLowerCase();
  if (searchCache.has(cacheKey)) {
    const cached = searchCache.get(cacheKey);
    searchCache.delete(cacheKey);
    searchCache.set(cacheKey, cached);
    return cached;
  }

  const url = new URL(GEOCODING_URL);
  url.searchParams.set("name", query);
  url.searchParams.set("count", "6");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`City search failed (HTTP ${response.status}).`);
  }

  const data = await response.json();
  const mapped = (data.results || []).map((item) => ({
    id: String(item.id),
    name: item.name,
    admin1: item.admin1 || "",
    country: item.country || "",
    countryCode: item.country_code || "",
    population: item.population || 0,
    latitude: item.latitude,
    longitude: item.longitude,
  }));

  if (searchCache.size >= MAX_SEARCH_CACHE) {
    const oldestKey = searchCache.keys().next().value;
    searchCache.delete(oldestKey);
  }
  searchCache.set(cacheKey, mapped);
  return mapped;
}

async function fetchWeather(city, signal) {
  const url = new URL(FORECAST_URL);
  url.searchParams.set("latitude", String(city.latitude));
  url.searchParams.set("longitude", String(city.longitude));
  url.searchParams.set(
    "current",
    "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure,cloud_cover"
  );
  url.searchParams.set(
    "hourly",
    "temperature_2m,weather_code,precipitation_probability,is_day"
  );
  url.searchParams.set(
    "daily",
    "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max,wind_speed_10m_max"
  );
  url.searchParams.set("temperature_unit", "celsius");
  url.searchParams.set("wind_speed_unit", "kmh");
  url.searchParams.set("precipitation_unit", "mm");
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("forecast_days", "5");

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Weather service returned HTTP ${response.status}.`);
  }
  return response.json();
}

function formatHourLabel(isoTime) {
  if (!isoTime || !isoTime.includes("T")) return "";
  const [, timePart = "00:00"] = isoTime.split("T");
  const [hour] = timePart.split(":").map(Number);
  const utcDate = new Date(Date.UTC(2026, 0, 1, hour, 0));
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", timeZone: "UTC" }).format(utcDate);
}

function renderHourlyForecast(data) {
  const hourly = data.hourly;
  if (!hourly || !Array.isArray(hourly.time) || !hourly.time.length) {
    els.hourlyList.replaceChildren();
    return;
  }

  const currentHourPrefix = (data.current?.time || "").slice(0, 13);
  let startIndex = hourly.time.findIndex((t) => t.slice(0, 13) >= currentHourPrefix);
  if (startIndex < 0) startIndex = 0;

  const sliceEnd = Math.min(startIndex + 24, hourly.time.length);
  let peakRainIdx = -1;
  let peakRainVal = 0;
  for (let i = startIndex; i < sliceEnd; i += 1) {
    const p = hourly.precipitation_probability?.[i] ?? 0;
    if (p > peakRainVal) {
      peakRainVal = p;
      peakRainIdx = i;
    }
  }

  els.hourlySummary.textContent =
    peakRainVal >= 20 && peakRainIdx >= 0
      ? `Peak rain: ${Math.round(peakRainVal)}% at ${peakRainIdx === startIndex ? "Now" : formatHourLabel(hourly.time[peakRainIdx])}`
      : "Low chance of rain";

  const cards = [];

  for (let i = startIndex; i < sliceEnd; i += 1) {
    const isNow = i === startIndex;
    const isPeakRain = peakRainVal >= 20 && i === peakRainIdx;
    const info = getWeatherInfo(hourly.weather_code[i], Boolean(hourly.is_day?.[i] ?? 1));
    const precip = hourly.precipitation_probability?.[i];

    const li = document.createElement("li");
    li.className = "hourly-card";
    if (isNow) {
      li.classList.add("is-now");
      li.setAttribute("aria-current", "time");
    }
    if (isPeakRain) {
      li.classList.add("is-peak-rain");
    }

    const timeEl = document.createElement("span");
    timeEl.className = "hourly-time";
    timeEl.textContent = isNow ? "Now" : formatHourLabel(hourly.time[i]);

    const iconWrap = document.createElement("div");
    iconWrap.className = "hourly-icon";
    iconWrap.setAttribute("aria-hidden", "true");
    iconWrap.append(createWeatherIcon(info.icon));

    const tempEl = document.createElement("span");
    tempEl.className = "hourly-temp";
    tempEl.textContent = formatTemp(hourly.temperature_2m[i]);

    const precipEl = document.createElement("span");
    precipEl.className = "hourly-precip";
    precipEl.textContent = typeof precip === "number" && precip >= 10 ? `${Math.round(precip)}%` : "";

    li.append(timeEl, iconWrap, tempEl, precipEl);
    cards.push(li);
  }

  els.hourlyList.replaceChildren(...cards);
}

function renderForecastDetail() {
  const idx = state.selectedForecastIndex;
  const daily = state.weatherData?.daily;
  if (idx === null || !daily || !daily.time?.[idx]) {
    els.forecastDetail.hidden = true;
    els.forecastDetail.replaceChildren();
    return;
  }

  const { day, date } = formatForecastDay(daily.time[idx], idx);
  const title = document.createElement("p");
  title.className = "forecast-detail-title";
  title.textContent = `${day} (${date}) — Daily Details`;

  const grid = document.createElement("dl");
  grid.className = "forecast-detail-grid";

  const entries = [
    ["Max Wind", formatWind(daily.wind_speed_10m_max?.[idx])],
    ["UV Index (max)", formatUvIndex(daily.uv_index_max?.[idx])],
    ["Precipitation", formatPrecip(daily.precipitation_sum?.[idx])],
    ["Sunrise / Sunset", `${formatClockTime(daily.sunrise?.[idx])} / ${formatClockTime(daily.sunset?.[idx])}`],
  ];

  entries.forEach(([label, value]) => {
    const wrap = document.createElement("div");
    wrap.className = "metric-item";
    const dt = document.createElement("dt");
    dt.className = "metric-label";
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.className = "metric-value";
    dd.textContent = value;
    wrap.append(dt, dd);
    grid.append(wrap);
  });

  els.forecastDetail.replaceChildren(title, grid);
  els.forecastDetail.hidden = false;
}

function toggleForecastDay(idx) {
  state.selectedForecastIndex = state.selectedForecastIndex === idx ? null : idx;
  els.forecastList.querySelectorAll(".forecast-card").forEach((btn, i) => {
    btn.setAttribute("aria-expanded", String(i === state.selectedForecastIndex));
  });
  renderForecastDetail();
}

function renderWeather() {
  const city = state.currentCity;
  const data = state.weatherData;
  if (!city || !data || !data.current || !data.daily) return;

  const current = data.current;
  const isDay = Boolean(current.is_day);
  const info = getWeatherInfo(current.weather_code, isDay);

  document.body.dataset.condition = info.theme;
  document.title = `${city.name} ${formatTemp(current.temperature_2m)} — Weather`;

  els.cityName.textContent = city.name;
  els.cityMeta.textContent = formatCityMeta(city) || `${city.latitude.toFixed(2)}°, ${city.longitude.toFixed(2)}°`;

  els.currentIcon.replaceChildren(createWeatherIcon(info.icon));
  els.currentTemp.textContent = formatTemp(current.temperature_2m);
  els.currentCondition.textContent = info.label;
  els.currentHiLo.textContent = `H: ${formatTemp(data.daily.temperature_2m_max[0])}  L: ${formatTemp(data.daily.temperature_2m_min[0])}`;

  els.metricFeels.textContent = formatTemp(current.apparent_temperature);
  els.metricHumidity.textContent = `${Math.round(current.relative_humidity_2m)}%`;
  const windDir = formatCompassDirection(current.wind_direction_10m);
  els.metricWind.replaceChildren();
  const windText = document.createTextNode(
    windDir ? `${formatWind(current.wind_speed_10m)} ${windDir}` : formatWind(current.wind_speed_10m)
  );
  els.metricWind.append(windText);
  if (typeof current.wind_direction_10m === "number") {
    els.metricWind.append(createWindArrow(current.wind_direction_10m));
  }
  els.metricPrecip.textContent = formatPrecip(current.precipitation);
  els.metricSunrise.textContent = formatClockTime(data.daily.sunrise?.[0]);
  els.metricSunset.textContent = formatClockTime(data.daily.sunset?.[0]);
  els.metricUv.textContent = formatUvIndex(data.daily.uv_index_max?.[0]);
  els.metricPressure.textContent = formatPressure(current.surface_pressure);
  els.metricClouds.textContent =
    typeof current.cloud_cover === "number" ? `${Math.round(current.cloud_cover)}%` : "—";
  els.updatedTime.textContent = formatLocalTime(current.time, data.timezone);

  const daily = data.daily;
  const maxTemps = daily.temperature_2m_max.slice(0, 5);
  const minTemps = daily.temperature_2m_min.slice(0, 5);
  const globalMin = Math.min(...minTemps);
  const globalMax = Math.max(...maxTemps);
  const tempSpan = Math.max(globalMax - globalMin, 1);

  const items = daily.time.slice(0, 5).map((dateStr, idx) => {
    const dayInfo = getWeatherInfo(daily.weather_code[idx], true);
    const { day, date } = formatForecastDay(dateStr, idx);
    const precipProb = daily.precipitation_probability_max?.[idx];
    const precipSum = daily.precipitation_sum?.[idx];

    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "forecast-card";
    btn.setAttribute("aria-expanded", String(state.selectedForecastIndex === idx));
    btn.setAttribute("aria-controls", "forecast-detail");
    btn.addEventListener("click", () => toggleForecastDay(idx));

    const dayEl = document.createElement("div");
    dayEl.className = "forecast-day";
    dayEl.textContent = day;
    const dateEl = document.createElement("span");
    dateEl.className = "forecast-date";
    dateEl.textContent = date;
    dayEl.append(dateEl);

    const iconWrap = document.createElement("div");
    iconWrap.className = "forecast-icon";
    iconWrap.setAttribute("aria-hidden", "true");
    iconWrap.append(createWeatherIcon(dayInfo.icon));

    const descEl = document.createElement("div");
    descEl.className = "forecast-desc";
    descEl.textContent = dayInfo.label;
    if ((typeof precipProb === "number" && precipProb > 0) || (typeof precipSum === "number" && precipSum > 0)) {
      const probEl = document.createElement("span");
      probEl.className = "forecast-precip";
      const parts = [];
      if (typeof precipProb === "number" && precipProb > 0) parts.push(`${Math.round(precipProb)}%`);
      if (typeof precipSum === "number" && precipSum >= 0.1) parts.push(formatPrecip(precipSum));
      probEl.textContent = parts.length ? parts.join(" · ") : "Trace";
      descEl.append(probEl);
    }

    const tempsEl = document.createElement("div");
    tempsEl.className = "forecast-temps";
    const highEl = document.createElement("span");
    highEl.className = "temp-high";
    highEl.textContent = formatTemp(daily.temperature_2m_max[idx]);
    highEl.setAttribute("aria-label", `High ${highEl.textContent}`);
    const lowEl = document.createElement("span");
    lowEl.className = "temp-low";
    lowEl.textContent = formatTemp(daily.temperature_2m_min[idx]);
    lowEl.setAttribute("aria-label", `Low ${lowEl.textContent}`);
    tempsEl.append(highEl, lowEl);

    const rangeTrack = document.createElement("div");
    rangeTrack.className = "temp-range-track";
    rangeTrack.setAttribute("aria-hidden", "true");
    const rangeFill = document.createElement("span");
    rangeFill.className = "temp-range-fill";
    const startPct = ((daily.temperature_2m_min[idx] - globalMin) / tempSpan) * 100;
    const widthPct = Math.max(((daily.temperature_2m_max[idx] - daily.temperature_2m_min[idx]) / tempSpan) * 100, 10);
    rangeFill.style.insetInlineStart = `${startPct}%`;
    rangeFill.style.inlineSize = `${Math.min(widthPct, 100 - startPct)}%`;
    rangeTrack.append(rangeFill);

    btn.append(dayEl, iconWrap, descEl, rangeTrack, tempsEl);
    li.append(btn);
    return li;
  });

  els.forecastList.replaceChildren(...items);
  renderForecastDetail();
  renderHourlyForecast(data);
  updateSaveButton();
  renderSavedCities();
  setViewState("data");
}

function isCitySaved(cityKey) {
  return state.savedCities.some((item) => item.key === cityKey);
}

function updateSaveButton() {
  if (!state.currentCity) return;
  const saved = isCitySaved(state.currentCity.key);
  els.saveCityBtn.setAttribute("aria-pressed", String(saved));
  els.saveCityLabel.textContent = saved ? "Saved" : "Save city";
}

function renderSavedCities() {
  const cities = state.savedCities;
  els.savedCount.textContent = String(cities.length);
  els.savedEmpty.hidden = cities.length > 0;
  els.clearSavedBtn.hidden = cities.length < 2;
  if (cities.length < 2) {
    els.clearSavedConfirm.hidden = true;
  }
  els.savedList.replaceChildren();

  const items = cities.map((city) => {
    const li = document.createElement("li");
    li.className = "saved-item";
    if (state.currentCity && state.currentCity.key === city.key) {
      li.classList.add("is-active");
    }

    const selectBtn = document.createElement("button");
    selectBtn.type = "button";
    selectBtn.className = "saved-select-btn";
    if (state.currentCity && state.currentCity.key === city.key) {
      selectBtn.setAttribute("aria-current", "true");
    }

    const textWrap = document.createElement("span");
    textWrap.className = "saved-city-text";

    const nameSpan = document.createElement("span");
    nameSpan.className = "saved-city-name";
    nameSpan.textContent = city.name;
    textWrap.append(nameSpan);

    const meta = formatCityMeta(city);
    if (meta) {
      const regionSpan = document.createElement("span");
      regionSpan.className = "saved-city-region";
      regionSpan.textContent = meta;
      textWrap.append(regionSpan);
    }

    selectBtn.append(textWrap);

    const mini = state.savedWeather[city.key];
    if (mini && typeof mini.temp === "number") {
      const weatherWrap = document.createElement("span");
      weatherWrap.className = "saved-city-weather";
      const iconWrap = document.createElement("span");
      iconWrap.className = "saved-mini-icon";
      iconWrap.setAttribute("aria-hidden", "true");
      iconWrap.append(createWeatherIcon(getWeatherInfo(mini.code, mini.isDay).icon));
      const tempSpan = document.createElement("span");
      tempSpan.textContent = formatTemp(mini.temp);
      weatherWrap.append(iconWrap, tempSpan);
      selectBtn.append(weatherWrap);
    }

    selectBtn.addEventListener("click", () => {
      loadWeatherForCity(city);
    });

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "saved-remove-btn";
    removeBtn.setAttribute("aria-label", `Remove ${city.name} from saved cities`);

    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    icon.setAttribute("fill", "none");
    icon.setAttribute("stroke", "currentColor");
    icon.setAttribute("stroke-width", "2");
    icon.setAttribute("stroke-linecap", "round");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M18 6 6 18M6 6l12 12");
    icon.append(path);
    removeBtn.append(icon);

    removeBtn.addEventListener("click", () => {
      removeSavedCity(city.key);
    });

    li.append(selectBtn, removeBtn);
    return li;
  });

  els.savedList.append(...items);
}

async function refreshSavedCitiesWeather() {
  if (!state.savedCities.length) return;
  try {
    const lats = state.savedCities.map((c) => c.latitude).join(",");
    const lons = state.savedCities.map((c) => c.longitude).join(",");
    const url = new URL(FORECAST_URL);
    url.searchParams.set("latitude", lats);
    url.searchParams.set("longitude", lons);
    url.searchParams.set("current", "temperature_2m,weather_code,is_day");
    url.searchParams.set("temperature_unit", "celsius");

    const response = await fetch(url);
    if (!response.ok) return;
    const raw = await response.json();
    const list = Array.isArray(raw) ? raw : [raw];
    state.savedCities.forEach((city, idx) => {
      const curr = list[idx]?.current;
      if (curr && typeof curr.temperature_2m === "number") {
        state.savedWeather[city.key] = {
          temp: curr.temperature_2m,
          code: curr.weather_code,
          isDay: Boolean(curr.is_day),
        };
      }
    });
    renderSavedCities();
  } catch {
    // Non-blocking enhancement; ignore transient failures
  }
}

function toggleSaveCurrentCity() {
  const city = state.currentCity;
  if (!city) return;

  if (isCitySaved(city.key)) {
    removeSavedCity(city.key);
    return;
  }

  const entry = {
    key: city.key,
    id: city.id,
    name: city.name,
    admin1: city.admin1 || "",
    country: city.country || "",
    latitude: city.latitude,
    longitude: city.longitude,
  };

  if (state.weatherData?.current) {
    state.savedWeather[city.key] = {
      temp: state.weatherData.current.temperature_2m,
      code: state.weatherData.current.weather_code,
      isDay: Boolean(state.weatherData.current.is_day),
    };
  }

  state.savedCities = [entry, ...state.savedCities].slice(0, MAX_SAVED_CITIES);
  writeStorage(STORAGE_KEYS.savedCities, state.savedCities);
  updateSaveButton();
  renderSavedCities();
  announce(`${city.name} added to saved cities.`);
}

function removeSavedCity(cityKey) {
  const target = state.savedCities.find((item) => item.key === cityKey);
  state.savedCities = state.savedCities.filter((item) => item.key !== cityKey);
  writeStorage(STORAGE_KEYS.savedCities, state.savedCities);
  updateSaveButton();
  renderSavedCities();
  if (target) {
    announce(`${target.name} removed from saved cities.`);
  }
}

function applyTheme() {
  const mode = state.theme;
  if (mode === "auto") {
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.documentElement.setAttribute("data-theme", mode);
  }
  const label = THEME_LABELS[mode] || "Auto";
  els.themeToggleLabel.textContent = label;
  els.themeToggleBtn.setAttribute("aria-label", `Theme: ${label}. Click to switch theme`);
  els.themeToggleBtn.title = `Theme: ${label}`;
}

function cycleTheme() {
  const currentIdx = THEME_MODES.indexOf(state.theme);
  state.theme = THEME_MODES[(currentIdx + 1) % THEME_MODES.length];
  writeStorage(STORAGE_KEYS.theme, state.theme);
  applyTheme();
  announce(`Theme set to ${THEME_LABELS[state.theme]}.`);
}

function syncUnitRadios() {
  els.unitRadios.forEach((radio) => {
    radio.checked = radio.value === state.unit;
  });
}

function setUnit(nextUnit) {
  if (nextUnit !== "C" && nextUnit !== "F") return;
  if (state.unit === nextUnit) return;
  state.unit = nextUnit;
  writeStorage(STORAGE_KEYS.unit, nextUnit);
  if (state.weatherData) {
    renderWeather();
  } else {
    renderSavedCities();
  }
  announce(`Units switched to degrees ${nextUnit === "F" ? "Fahrenheit" : "Celsius"}.`);
}

function readCityFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const lat = Number(params.get("lat"));
    const lon = Number(params.get("lon"));
    const name = params.get("name")?.trim();
    if (!name || !params.has("lat") || !params.has("lon") || Number.isNaN(lat) || Number.isNaN(lon)) {
      return null;
    }
    return {
      name,
      admin1: params.get("admin1") || "",
      country: params.get("country") || "",
      latitude: lat,
      longitude: lon,
    };
  } catch {
    return null;
  }
}

function syncCityToUrl(city) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("name", city.name);
    url.searchParams.set("lat", Number(city.latitude).toFixed(4));
    url.searchParams.set("lon", Number(city.longitude).toFixed(4));
    if (city.admin1) url.searchParams.set("admin1", city.admin1);
    else url.searchParams.delete("admin1");
    if (city.country) url.searchParams.set("country", city.country);
    else url.searchParams.delete("country");
    window.history.replaceState(null, "", url.toString());
  } catch {
    // Ignore history API restrictions
  }
}

async function handleCopyLink() {
  if (!state.currentCity) return;
  syncCityToUrl(state.currentCity);
  const shareUrl = window.location.href;
  try {
    await navigator.clipboard.writeText(shareUrl);
    els.shareBtnLabel.textContent = "Copied!";
    announce("Forecast link copied to clipboard.");
  } catch {
    els.shareBtnLabel.textContent = "Link ready";
    announce("Share link updated in your browser address bar.");
  }
  window.setTimeout(() => {
    els.shareBtnLabel.textContent = "Copy link";
  }, 1800);
}

async function loadWeatherForCity(city, { announceUpdate = true } = {}) {
  if (state.weatherAbort) {
    state.weatherAbort.abort();
  }
  const controller = new AbortController();
  state.weatherAbort = controller;
  state.lastRequestedCity = city;

  setViewState("loading");

  try {
    const data = await fetchWeather(city, controller.signal);
    if (controller.signal.aborted) return;

    state.currentCity = { ...city, key: formatCityKey(city) };
    state.weatherData = data;
    state.selectedForecastIndex = null;
    writeStorage(STORAGE_KEYS.lastCity, state.currentCity);
    syncCityToUrl(state.currentCity);
    renderWeather();

    if (announceUpdate) {
      const info = getWeatherInfo(data.current.weather_code, Boolean(data.current.is_day));
      announce(`Loaded weather for ${city.name}: ${formatTemp(data.current.temperature_2m)}, ${info.label}.`);
    }
  } catch (error) {
    if (error.name === "AbortError") return;
    setViewState("error", {
      title: `Couldn't load weather for ${city.name}`,
      message: error.message || "Check your internet connection and try again.",
    });
  }
}

function updateClearButton() {
  els.clearSearchBtn.hidden = els.input.value.length === 0;
}

function selectCity(city) {
  hideSuggestions();
  els.input.value = city.name;
  updateClearButton();
  recordRecentSearch(city);
  loadWeatherForCity(city);
}

async function handleSearchSubmit(event) {
  event.preventDefault();
  window.clearTimeout(state.debounceTimer);

  if (state.activeSuggestionIndex >= 0 && state.suggestions[state.activeSuggestionIndex]) {
    selectCity(state.suggestions[state.activeSuggestionIndex]);
    return;
  }

  const query = els.input.value.trim();
  if (!query) {
    hideSuggestions();
    setViewState("error", {
      title: "Enter a city name",
      message: "Type a city such as Tokyo, Paris, or New York to look up the weather.",
    });
    els.input.focus();
    return;
  }

  hideSuggestions();
  setViewState("loading");

  if (state.suggestionAbort) {
    state.suggestionAbort.abort();
  }
  const controller = new AbortController();
  state.suggestionAbort = controller;

  try {
    const results = await fetchCities(query, controller.signal);
    if (controller.signal.aborted) return;

    if (!results.length) {
      setViewState("error", {
        title: `No city found for "${query}"`,
        message: "Check the spelling or try a nearby major city.",
      });
      return;
    }

    recordRecentSearch(results[0]);
    await loadWeatherForCity(results[0]);
  } catch (error) {
    if (error.name === "AbortError") return;
    setViewState("error", {
      title: "Search unavailable",
      message: error.message || "Unable to reach the geocoding service. Please try again.",
    });
  }
}

function handleSearchInput() {
  updateClearButton();
  window.clearTimeout(state.debounceTimer);
  const query = els.input.value.trim();

  if (query.length < 2) {
    if (state.suggestionAbort) state.suggestionAbort.abort();
    hideSuggestions();
    return;
  }

  state.debounceTimer = window.setTimeout(async () => {
    if (state.suggestionAbort) state.suggestionAbort.abort();
    const controller = new AbortController();
    state.suggestionAbort = controller;

    try {
      const results = await fetchCities(query, controller.signal);
      if (!controller.signal.aborted && document.activeElement === els.input) {
        renderSuggestions(results);
      }
    } catch {
      hideSuggestions();
    }
  }, 260);
}

function handleSearchKeydown(event) {
  if (event.isComposing) return;

  if (els.suggestions.hidden) return;

  if (event.key === "ArrowDown") {
    event.preventDefault();
    setActiveSuggestion(state.activeSuggestionIndex + 1);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    setActiveSuggestion(state.activeSuggestionIndex - 1);
  } else if (event.key === "Escape") {
    event.preventDefault();
    hideSuggestions();
  }
}

async function reverseGeocode(latitude, longitude) {
  try {
    const url = new URL(REVERSE_GEOCODING_URL);
    url.searchParams.set("latitude", String(latitude));
    url.searchParams.set("longitude", String(longitude));
    url.searchParams.set("localityLanguage", "en");
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.json();
    const name = data.city || data.locality || data.principalSubdivision;
    if (!name) return null;
    return {
      id: `geo-${latitude.toFixed(2)}-${longitude.toFixed(2)}`,
      name,
      admin1: data.principalSubdivision && data.principalSubdivision !== name ? data.principalSubdivision : "",
      country: data.countryName || "",
      latitude,
      longitude,
    };
  } catch {
    return null;
  }
}

function handleUseMyLocation() {
  if (!navigator.geolocation) {
    setViewState("error", {
      title: "Location unavailable",
      message: "Your browser doesn't support geolocation. Search for a city instead.",
    });
    return;
  }

  hideSuggestions();
  els.locateBtn.disabled = true;
  setViewState("loading");

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { latitude, longitude } = position.coords;
      const resolved = await reverseGeocode(latitude, longitude);
      const city = resolved || {
        id: `geo-${latitude.toFixed(2)}-${longitude.toFixed(2)}`,
        name: "Current location",
        admin1: "",
        country: `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`,
        latitude,
        longitude,
      };
      els.input.value = city.name === "Current location" ? "" : city.name;
      els.locateBtn.disabled = false;
      loadWeatherForCity(city);
    },
    (error) => {
      els.locateBtn.disabled = false;
      const messages = {
        1: "Location permission was denied. Allow access in your browser settings or search manually.",
        2: "Your position could not be determined. Please try searching for a city instead.",
        3: "Location lookup timed out. Please try again or search manually.",
      };
      setViewState("error", {
        title: "Couldn't get your location",
        message: messages[error.code] || "Please try searching for a city instead.",
      });
    },
    { timeout: 10000, maximumAge: 300000 }
  );
}

els.form.addEventListener("submit", handleSearchSubmit);
els.clearSearchBtn.addEventListener("click", () => {
  els.input.value = "";
  updateClearButton();
  hideSuggestions();
  els.input.focus();
});
els.locateBtn.addEventListener("click", handleUseMyLocation);
els.input.addEventListener("input", handleSearchInput);
els.input.addEventListener("focus", () => {
  if (!els.input.value.trim() && state.recentSearches.length) {
    renderSuggestions(state.recentSearches, "Recent searches");
  }
});
els.input.addEventListener("keydown", handleSearchKeydown);

document.addEventListener("keydown", (event) => {
  if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.target;
  const tag = target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
  event.preventDefault();
  els.input.focus();
  els.input.select();
});
els.input.addEventListener("blur", () => {
  window.setTimeout(hideSuggestions, 120);
});

els.retryBtn.addEventListener("click", () => {
  if (state.lastRequestedCity) {
    loadWeatherForCity(state.lastRequestedCity);
  } else {
    els.input.focus();
  }
});

els.saveCityBtn.addEventListener("click", toggleSaveCurrentCity);
els.themeToggleBtn.addEventListener("click", cycleTheme);
els.clearSavedBtn.addEventListener("click", () => {
  els.clearSavedConfirm.hidden = false;
  els.cancelClearSaved.focus();
});
els.cancelClearSaved.addEventListener("click", () => {
  els.clearSavedConfirm.hidden = true;
  els.clearSavedBtn.focus();
});
els.confirmClearSaved.addEventListener("click", () => {
  state.savedCities = [];
  state.savedWeather = {};
  writeStorage(STORAGE_KEYS.savedCities, []);
  els.clearSavedConfirm.hidden = true;
  updateSaveButton();
  renderSavedCities();
  announce("All saved cities removed.");
});
els.shareBtn.addEventListener("click", handleCopyLink);

els.refreshBtn.addEventListener("click", () => {
  if (state.currentCity) {
    loadWeatherForCity(state.currentCity);
  }
});

els.unitRadios.forEach((radio) => {
  radio.addEventListener("change", (event) => {
    if (event.target.checked) {
      setUnit(event.target.value);
    }
  });
});

function renderQuickPicks() {
  const buttons = QUICK_PICKS.map((city) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-btn";
    btn.textContent = city.name;
    btn.addEventListener("click", () => {
      loadWeatherForCity(city);
    });
    return btn;
  });
  els.quickPicksList.replaceChildren(...buttons);
}

function syncOfflineBanner() {
  const isOffline = !navigator.onLine;
  els.offlineBanner.hidden = !isOffline;
}

window.addEventListener("offline", () => {
  syncOfflineBanner();
  announce("You are offline. Showing the last loaded forecast.");
});

window.addEventListener("online", () => {
  syncOfflineBanner();
  announce("Back online. Refreshing weather data.");
  if (state.currentCity) {
    loadWeatherForCity(state.currentCity, { announceUpdate: false });
    refreshSavedCitiesWeather();
  }
});

// Initialize persisted theme, unit, saved cities list, and load last viewed city
syncOfflineBanner();
applyTheme();
syncUnitRadios();
renderSavedCities();
renderQuickPicks();
refreshSavedCitiesWeather();

const urlCity = readCityFromUrl();
const lastCity = readStorage(STORAGE_KEYS.lastCity, null);
const initialCity =
  urlCity ||
  (lastCity && typeof lastCity.latitude === "number" && typeof lastCity.longitude === "number"
    ? lastCity
    : state.savedCities[0] || DEFAULT_CITY);

loadWeatherForCity(initialCity, { announceUpdate: false });
