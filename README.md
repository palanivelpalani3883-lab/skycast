# SkyCast — Live Weather Intelligence Dashboard

SkyCast is a responsive, single-page weather dashboard built with semantic HTML, modern CSS, and vanilla JavaScript. Search for a city anywhere in the world to see current conditions and a five-day forecast.

## Run locally

No build tools, dependencies, or API key are needed. Open `index.html` in a browser, or serve this folder with any static web server. The browser must be able to reach the Open-Meteo APIs.

## Features

- Worldwide city search, Enter-key support, popular-city shortcuts, and debounced shortcut searches.
- Current temperature, weather description, daily high/low, and a five-day forecast.
- Weather conditions and icons mapped from Open-Meteo WMO weather codes.
- Loading feedback, empty-input validation, friendly not-found, network, and API error messages.
- Saves the last successful city in LocalStorage and restores its weather on the next visit.
- Responsive layout, keyboard focus styles, accessible labels and status announcements, and reduced-motion support.

## APIs

SkyCast uses the free, keyless Open-Meteo services:

- **Geocoding:** `https://geocoding-api.open-meteo.com/v1/search` resolves the entered city into a location and coordinates. City names are URL-encoded by `URLSearchParams`.
- **Forecast:** `https://api.open-meteo.com/v1/forecast` retrieves current temperature and weather code plus daily weather codes and high/low temperatures for five days.

Both endpoints are centralized in `API_URLS` in `script.js`. The app checks each HTTP response before parsing JSON and validates the returned data before rendering it.

## Error handling

An empty query is rejected before a request. An empty geocoding result produces a city-not-found message; fetch connection failures produce a network message; HTTP errors, invalid JSON, and unexpected response shapes produce a temporary-unavailable message. While a request is running, the search button is disabled and the previous weather is cleared, so old results cannot be mistaken for the new search. The button is restored after the request completes.

## Project files

```text
skycast/
├── index.html
├── style.css
├── script.js
└── README.md
```

## GitHub Pages

This is a static site and is ready to publish with GitHub Pages. Create a GitHub repository, add these four files, and in **Settings → Pages** choose **Deploy from a branch**, select the default branch and the `/ (root)` folder, then save. GitHub will provide the published URL when deployment finishes.
