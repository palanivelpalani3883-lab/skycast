"use strict";

const API_URLS = Object.freeze({
  geocoding: "https://geocoding-api.open-meteo.com/v1/search",
  forecast: "https://api.open-meteo.com/v1/forecast"
});

const STORAGE_KEY = "skycast.lastCity";
const SEARCH_DEBOUNCE_MS = 300;

const WEATHER_CODES = Object.freeze({
  0: { description: "Clear sky", icon: "☀️" },
  1: { description: "Mainly clear", icon: "🌤️" },
  2: { description: "Partly cloudy", icon: "⛅" },
  3: { description: "Overcast", icon: "☁️" },
  45: { description: "Fog", icon: "🌫️" },
  48: { description: "Fog", icon: "🌫️" },
  51: { description: "Drizzle", icon: "🌦️" },
  53: { description: "Drizzle", icon: "🌦️" },
  55: { description: "Drizzle", icon: "🌧️" },
  56: { description: "Drizzle", icon: "🌧️" },
  57: { description: "Drizzle", icon: "🌧️" },
  61: { description: "Rain", icon: "🌦️" },
  63: { description: "Rain", icon: "🌧️" },
  65: { description: "Rain", icon: "🌧️" },
  66: { description: "Rain", icon: "🌧️" },
  67: { description: "Rain", icon: "🌧️" },
  71: { description: "Snow", icon: "🌨️" },
  73: { description: "Snow", icon: "❄️" },
  75: { description: "Snow", icon: "❄️" },
  77: { description: "Snow", icon: "🌨️" },
  80: { description: "Rain", icon: "🌦️" },
  81: { description: "Rain", icon: "🌧️" },
  82: { description: "Rain", icon: "🌧️" },
  85: { description: "Snow", icon: "🌨️" },
  86: { description: "Snow", icon: "❄️" },
  95: { description: "Thunderstorm", icon: "⛈️" },
  96: { description: "Thunderstorm", icon: "⛈️" },
  99: { description: "Thunderstorm", icon: "⛈️" }
});

const elements = {
  form: document.querySelector("#search-form"),
  input: document.querySelector("#city-input"),
  searchButton: document.querySelector("#search-button"),
  searchFeedback: document.querySelector("#search-feedback"),
  headerLocation: document.querySelector("#header-location"),
  currentCity: document.querySelector("#current-city"),
  currentCountry: document.querySelector("#current-country"),
  currentIcon: document.querySelector("#current-icon"),
  currentTemperature: document.querySelector("#current-temperature"),
  currentCondition: document.querySelector("#current-condition"),
  currentHigh: document.querySelector("#current-high"),
  currentLow: document.querySelector("#current-low"),
  dataStatus: document.querySelector("#data-status"),
  updatedLabel: document.querySelector("#updated-label"),
  weatherState: document.querySelector("#weather-state"),
  loadingSpinner: document.querySelector("#loading-spinner"),
  weatherMessage: document.querySelector("#weather-message"),
  forecastGrid: document.querySelector("#forecast-grid"),
  forecastTimezone: document.querySelector("#forecast-timezone")
};

let searchTimer;
let activeRequest = 0;

function getWeatherDescription(code) {
  return WEATHER_CODES[code] || { description: "Conditions unavailable", icon: "🌡️" };
}

function validateCity(name) {
  return typeof name === "string" && name.trim().length > 0;
}

function saveCity(name) {
  try {
    localStorage.setItem(STORAGE_KEY, name.trim());
  } catch (error) {
    console.warn("SkyCast could not save the last searched city.", error);
  }
}

function loadLastCity() {
  try {
    const city = localStorage.getItem(STORAGE_KEY);
    return city && city.trim() ? city.trim() : "";
  } catch (error) {
    console.warn("SkyCast could not read the saved city.", error);
    return "";
  }
}

function setWeatherMessage(message, isError) {
  elements.weatherState.hidden = false;
  elements.weatherState.classList.toggle("is-error", Boolean(isError));
  elements.weatherMessage.textContent = message;
}

function clearWeatherMessage() {
  elements.weatherState.hidden = true;
  elements.weatherState.classList.remove("is-error");
}

function showLoading() {
  elements.searchButton.disabled = true;
  elements.searchButton.querySelector("span").textContent = "Loading";
  elements.searchFeedback.textContent = "";
  elements.currentCity.textContent = "Finding your city…";
  elements.currentCountry.textContent = "Getting the latest forecast.";
  elements.currentIcon.textContent = "⏳";
  elements.currentTemperature.textContent = "--";
  elements.currentCondition.textContent = "Please wait";
  elements.currentHigh.textContent = "--°";
  elements.currentLow.textContent = "--°";
  elements.dataStatus.textContent = "Updating";
  elements.headerLocation.textContent = "Finding location";
  elements.updatedLabel.textContent = "Updating live conditions";
  elements.forecastTimezone.textContent = "Loading forecast…";
  elements.forecastGrid.replaceChildren();
  setWeatherMessage("Fetching weather information…", false);
}

function showError(message) {
  elements.searchFeedback.textContent = message;
  elements.currentCity.textContent = "Weather unavailable";
  elements.currentCountry.textContent = "Try another city or search again in a moment.";
  elements.currentIcon.textContent = "🌥️";
  elements.currentTemperature.textContent = "--";
  elements.currentCondition.textContent = "No current conditions";
  elements.currentHigh.textContent = "--°";
  elements.currentLow.textContent = "--°";
  elements.dataStatus.textContent = "Unavailable";
  elements.headerLocation.textContent = "Your location";
  elements.updatedLabel.textContent = "Live weather, worldwide";
  elements.forecastTimezone.textContent = "Your week, simplified";
  elements.forecastGrid.replaceChildren();
  setWeatherMessage(message, true);
}

function formatTemperature(value) {
  return `${Math.round(value)}°`;
}

function renderCurrentWeather(data) {
  const { location, weather } = data;
  const current = weather.current;
  const today = weather.daily;
  const condition = getWeatherDescription(current.weather_code);
  const country = location.country || location.admin1 || "";

  elements.currentCity.textContent = location.name;
  elements.currentCountry.textContent = country
    ? `${country} · ${location.latitude.toFixed(2)}°, ${location.longitude.toFixed(2)}°`
    : `${location.latitude.toFixed(2)}°, ${location.longitude.toFixed(2)}°`;
  elements.currentIcon.textContent = condition.icon;
  elements.currentTemperature.textContent = formatTemperature(current.temperature_2m).replace("°", "");
  elements.currentCondition.textContent = condition.description;
  elements.currentHigh.textContent = formatTemperature(today.temperature_2m_max[0]);
  elements.currentLow.textContent = formatTemperature(today.temperature_2m_min[0]);
  elements.headerLocation.textContent = country ? `${location.name}, ${country}` : location.name;
  elements.dataStatus.textContent = "Live";
  elements.updatedLabel.textContent = `Updated ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
  elements.forecastTimezone.textContent = weather.timezone || "Local forecast";
}

function renderForecast(data) {
  const fragment = document.createDocumentFragment();
  const daily = data.weather.daily;

  daily.time.forEach((dateString, index) => {
    const date = new Date(`${dateString}T12:00:00`);
    const condition = getWeatherDescription(daily.weather_code[index]);
    const card = document.createElement("article");
    card.className = "forecast-card";
    card.setAttribute("aria-label", `${date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}: ${condition.description}, high ${Math.round(daily.temperature_2m_max[index])} degrees, low ${Math.round(daily.temperature_2m_min[index])} degrees Celsius`);

    const day = document.createElement("span");
    day.className = "forecast-day";
    day.textContent = index === 0 ? "Today" : date.toLocaleDateString(undefined, { weekday: "short" });

    const dateLabel = document.createElement("span");
    dateLabel.className = "forecast-date";
    dateLabel.textContent = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });

    const icon = document.createElement("span");
    icon.className = "forecast-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = condition.icon;

    const description = document.createElement("span");
    description.className = "forecast-condition";
    description.textContent = condition.description;

    const temperatures = document.createElement("div");
    temperatures.className = "forecast-temperatures";

    const high = document.createElement("span");
    high.className = "forecast-high";
    high.textContent = formatTemperature(daily.temperature_2m_max[index]);

    const low = document.createElement("span");
    low.className = "forecast-low";
    low.textContent = formatTemperature(daily.temperature_2m_min[index]);

    temperatures.append(high, low);
    card.append(day, dateLabel, icon, description, temperatures);
    fragment.append(card);
  });

  elements.forecastGrid.replaceChildren(fragment);
}

async function findCity(name) {
  const url = new URL(API_URLS.geocoding);
  url.search = `name=${encodeURIComponent(name)}&count=1&language=en&format=json`;

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error("api");
  }

  const data = await response.json();
  if (!data || (data.results !== undefined && !Array.isArray(data.results))) {
    throw new Error("api");
  }

  const results = data.results || [];
  if (results.length === 0) {
    throw new Error("not-found");
  }

  const location = results[0];
  if (
    !location ||
    typeof location.name !== "string" ||
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude)
  ) {
    throw new Error("api");
  }

  return location;
}

async function getWeather(lat, lon) {
  const url = new URL(API_URLS.forecast);
  url.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: "temperature_2m,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    timezone: "auto",
    forecast_days: "5"
  }).toString();

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error("api");
  }

  const data = await response.json();
  if (
    !data ||
    !data.current ||
    !Number.isFinite(data.current.temperature_2m) ||
    !Number.isFinite(data.current.weather_code) ||
    !data.daily ||
    !Array.isArray(data.daily.time) ||
    !Array.isArray(data.daily.weather_code) ||
    !Array.isArray(data.daily.temperature_2m_max) ||
    !Array.isArray(data.daily.temperature_2m_min) ||
    data.daily.time.length < 5 ||
    data.daily.weather_code.length < 5 ||
    data.daily.temperature_2m_max.length < 5 ||
    data.daily.temperature_2m_min.length < 5
  ) {
    throw new Error("api");
  }

  for (let index = 0; index < 5; index += 1) {
    if (
      typeof data.daily.time[index] !== "string" ||
      !Number.isFinite(data.daily.weather_code[index]) ||
      !Number.isFinite(data.daily.temperature_2m_max[index]) ||
      !Number.isFinite(data.daily.temperature_2m_min[index])
    ) {
      throw new Error("api");
    }
  }

  return data;
}

function getSearchErrorMessage(error) {
  if (error && error.message === "not-found") {
    return "City not found. Please check the spelling.";
  }
  if (error instanceof TypeError) {
    return "Unable to connect. Please check your internet connection.";
  }
  return "Weather information is temporarily unavailable.";
}

async function searchCity(name) {
  if (!validateCity(name)) {
    elements.searchFeedback.textContent = "Please enter a city name.";
    elements.input.focus();
    return;
  }

  const city = name.trim();
  const requestId = ++activeRequest;
  showLoading();

  try {
    const location = await findCity(city);
    const weather = await getWeather(location.latitude, location.longitude);

    if (requestId !== activeRequest) {
      return;
    }

    renderCurrentWeather({ location, weather });
    renderForecast({ weather });
    saveCity(city);
    clearWeatherMessage();
  } catch (error) {
    if (requestId !== activeRequest) {
      return;
    }
    showError(getSearchErrorMessage(error));
  } finally {
    if (requestId === activeRequest) {
      elements.searchButton.disabled = false;
      elements.searchButton.querySelector("span").textContent = "Search";
    }
  }
}

function scheduleSearch(name) {
  const city = name.trim();

  if (searchTimer) {
    window.clearTimeout(searchTimer);
  }

  if (elements.searchButton.disabled) {
    return;
  }

  searchTimer = window.setTimeout(() => {
    searchTimer = undefined;
    void searchCity(city);
  }, SEARCH_DEBOUNCE_MS);
}

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (searchTimer) {
    window.clearTimeout(searchTimer);
    searchTimer = undefined;
  }
  if (!validateCity(elements.input.value)) {
    void searchCity(elements.input.value);
    return;
  }
  scheduleSearch(elements.input.value);
});

elements.input.addEventListener("input", () => {
  elements.searchFeedback.textContent = "";
});

document.querySelectorAll(".city-chip").forEach((button) => {
  button.addEventListener("click", () => {
    const city = button.dataset.city;
    elements.input.value = city;
    scheduleSearch(city);
  });
});

const savedCity = loadLastCity();
if (savedCity) {
  elements.input.value = savedCity;
  scheduleSearch(savedCity);
}
