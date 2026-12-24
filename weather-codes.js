// WMO Weather interpretation codes used by Open-Meteo
// Reference: https://open-meteo.com/en/docs#weathervariables

const WEATHER_CODE_MAP = {
  0: { label: "Clear sky", icon: "sun", theme: "clear-day" },
  1: { label: "Mainly clear", icon: "sun", theme: "clear-day" },
  2: { label: "Partly cloudy", icon: "partly-cloudy", theme: "cloudy" },
  3: { label: "Overcast", icon: "cloud", theme: "cloudy" },
  45: { label: "Fog", icon: "fog", theme: "fog" },
  48: { label: "Depositing rime fog", icon: "fog", theme: "fog" },
  51: { label: "Light drizzle", icon: "rain", theme: "rain" },
  53: { label: "Moderate drizzle", icon: "rain", theme: "rain" },
  55: { label: "Dense drizzle", icon: "rain", theme: "rain" },
  56: { label: "Light freezing drizzle", icon: "sleet", theme: "snow" },
  57: { label: "Dense freezing drizzle", icon: "sleet", theme: "snow" },
  61: { label: "Slight rain", icon: "rain", theme: "rain" },
  63: { label: "Moderate rain", icon: "rain", theme: "rain" },
  65: { label: "Heavy rain", icon: "heavy-rain", theme: "rain" },
  66: { label: "Light freezing rain", icon: "sleet", theme: "snow" },
  67: { label: "Heavy freezing rain", icon: "sleet", theme: "snow" },
  71: { label: "Slight snow", icon: "snow", theme: "snow" },
  73: { label: "Moderate snow", icon: "snow", theme: "snow" },
  75: { label: "Heavy snow", icon: "snow", theme: "snow" },
  77: { label: "Snow grains", icon: "snow", theme: "snow" },
  80: { label: "Slight rain showers", icon: "rain", theme: "rain" },
  81: { label: "Moderate rain showers", icon: "rain", theme: "rain" },
  82: { label: "Violent rain showers", icon: "heavy-rain", theme: "storm" },
  85: { label: "Slight snow showers", icon: "snow", theme: "snow" },
  86: { label: "Heavy snow showers", icon: "snow", theme: "snow" },
  95: { label: "Thunderstorm", icon: "storm", theme: "storm" },
  96: { label: "Thunderstorm with hail", icon: "storm", theme: "storm" },
  99: { label: "Thunderstorm with heavy hail", icon: "storm", theme: "storm" },
};

const DEFAULT_INFO = {
  label: "Unknown conditions",
  icon: "cloud",
  theme: "default",
};

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
}

function buildCloudPath(fill = "#94a3b8", stroke = "#64748b", transform = "") {
  const attrs = {
    d: "M17.5 18.5h-10a4.2 4.2 0 0 1-.8-8.3 5.5 5.5 0 0 1 10.6-1.4A3.8 3.8 0 0 1 17.5 18.5Z",
    fill,
    stroke,
    "stroke-width": "1.2",
    "stroke-linejoin": "round",
  };
  if (transform) {
    attrs.transform = transform;
  }
  return svgEl("path", attrs);
}

/**
 * Returns weather metadata (label, icon key, body theme) for a WMO code.
 */
export function getWeatherInfo(code, isDay = true) {
  const entry = WEATHER_CODE_MAP[code] || DEFAULT_INFO;
  if (!isDay && (code === 0 || code === 1)) {
    return {
      label: entry.label,
      icon: "moon",
      theme: "clear-night",
    };
  }
  if (!isDay && code === 2) {
    return {
      label: entry.label,
      icon: "partly-cloudy-night",
      theme: "clear-night",
    };
  }
  return entry;
}

/**
 * Creates a decorative inline SVG element for the given weather icon key.
 */
export function createWeatherIcon(iconKey) {
  const svg = svgEl("svg", {
    viewBox: "0 0 24 24",
    "aria-hidden": "true",
    fill: "none",
  });

  switch (iconKey) {
    case "sun": {
      svg.append(
        svgEl("circle", { cx: 12, cy: 12, r: 4.5, fill: "#fbbf24", stroke: "#d97706", "stroke-width": 1.2 }),
        svgEl("path", {
          d: "M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4",
          stroke: "#f59e0b",
          "stroke-width": 1.8,
          "stroke-linecap": "round",
        })
      );
      break;
    }

    case "moon": {
      svg.append(
        svgEl("path", {
          d: "M19.2 14.5A7.5 7.5 0 0 1 9.5 4.8a7.5 7.5 0 1 0 9.7 9.7Z",
          fill: "#818cf8",
          stroke: "#4f46e5",
          "stroke-width": 1.2,
          "stroke-linejoin": "round",
        }),
        svgEl("circle", { cx: 16.5, cy: 6.5, r: 1, fill: "#c7d2fe" }),
        svgEl("circle", { cx: 19, cy: 9.5, r: 0.75, fill: "#c7d2fe" })
      );
      break;
    }

    case "partly-cloudy": {
      svg.append(
        svgEl("circle", { cx: 9, cy: 9, r: 3.4, fill: "#fbbf24", stroke: "#d97706", "stroke-width": 1.1 }),
        svgEl("path", {
          d: "M9 3.5v1.3M4.5 9H3.2M5.4 5.4l.9.9M12.6 5.4l-.9.9",
          stroke: "#f59e0b",
          "stroke-width": 1.5,
          "stroke-linecap": "round",
        }),
        buildCloudPath("#e2e8f0", "#64748b", "translate(1.5 1)")
      );
      break;
    }

    case "partly-cloudy-night": {
      svg.append(
        svgEl("path", {
          d: "M13.2 8.8A4.2 4.2 0 0 1 7.8 4.2a4.3 4.3 0 1 0 5.4 4.6Z",
          fill: "#818cf8",
          stroke: "#4f46e5",
          "stroke-width": 1.1,
        }),
        buildCloudPath("#cbd5e1", "#64748b", "translate(1.5 1.5)")
      );
      break;
    }

    case "fog": {
      svg.append(
        buildCloudPath("#cbd5e1", "#64748b", "translate(0 -3)"),
        svgEl("path", {
          d: "M4 17.5h16M6 20.5h12",
          stroke: "#64748b",
          "stroke-width": 1.7,
          "stroke-linecap": "round",
        })
      );
      break;
    }

    case "rain": {
      svg.append(
        buildCloudPath("#cbd5e1", "#64748b", "translate(0 -3)"),
        svgEl("path", {
          d: "M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3",
          stroke: "#0284c7",
          "stroke-width": 1.8,
          "stroke-linecap": "round",
        })
      );
      break;
    }

    case "heavy-rain": {
      svg.append(
        buildCloudPath("#94a3b8", "#475569", "translate(0 -3.5)"),
        svgEl("path", {
          d: "M7.5 16.5l-1.5 4.2M11.5 16.5l-1.5 4.2M15.5 16.5l-1.5 4.2M18.8 17.2l-1 2.8",
          stroke: "#0369a1",
          "stroke-width": 1.8,
          "stroke-linecap": "round",
        })
      );
      break;
    }

    case "sleet": {
      svg.append(
        buildCloudPath("#cbd5e1", "#64748b", "translate(0 -3)"),
        svgEl("path", {
          d: "M8.5 17.5l-1 3M16 17.5l-1 3",
          stroke: "#0284c7",
          "stroke-width": 1.7,
          "stroke-linecap": "round",
        }),
        svgEl("circle", { cx: 12.2, cy: 19, r: 1.2, fill: "#bae6fd", stroke: "#0284c7", "stroke-width": 0.9 })
      );
      break;
    }

    case "snow": {
      svg.append(
        buildCloudPath("#e2e8f0", "#64748b", "translate(0 -3)"),
        svgEl("circle", { cx: 8, cy: 18.5, r: 1.2, fill: "#38bdf8" }),
        svgEl("circle", { cx: 12, cy: 20, r: 1.2, fill: "#38bdf8" }),
        svgEl("circle", { cx: 16, cy: 18.5, r: 1.2, fill: "#38bdf8" })
      );
      break;
    }

    case "storm": {
      svg.append(
        buildCloudPath("#64748b", "#334155", "translate(0 -3.5)"),
        svgEl("path", {
          d: "M13 14.5l-3 4h2.5l-1 3.5 4-4.8h-2.5l1.2-2.7Z",
          fill: "#fbbf24",
          stroke: "#b45309",
          "stroke-width": 0.9,
          "stroke-linejoin": "round",
        })
      );
      break;
    }

    default: {
      svg.append(buildCloudPath("#cbd5e1", "#64748b", "translate(0 -1.5)"));
      break;
    }
  }

  return svg;
}
