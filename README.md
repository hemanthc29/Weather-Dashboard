# Atmosphere - Premium Weather Dashboard

Atmosphere is a modern, interactive, and responsive Weather Dashboard built using standard HTML5, CSS3, and JavaScript. It provides real-time weather analytics, hourly/daily forecasts, AQI details, and interactive radar tracking with a glassmorphism design.

## Features

- 🌍 **Multi-format Location Search**: Search by City name, State, Country, or ZIP code.
- 📍 **Browser Geolocation**: Instant access to your local weather using standard browser Geolocation APIs with graceful error fallbacks.
- 🌤 **Current Weather**: Temperature, Feels Like, min/max range, descriptive weather icons, and localized live ticking clock.
- 🌈 **Dynamic Backgrounds & Particle Effects**: The backdrop changes gradients automatically based on weather conditions (Sunny, Cloudy, Rainy, Thunderstorm, Snow, Fog, Sunrise, Night), and spawns isolated custom CSS particles (raindrops, snowflakes, lightning strobes, glowing rays, drifting clouds, sweeping mist) inside the current weather card.
- 🗺 **Interactive Map**: Toggles between a Leaflet-based Rain Radar overlay (using keyless RainViewer tiles) and an interactive embed from Windy.
- 📊 **Detailed Weather Highlights**:
  - **Air Quality Index (AQI)**: US AQI, PM2.5, PM10, NO₂, and O₃ tracking with interactive visual meters.
  - **UV Index**: Dynamic semi-circular gauge displaying UV severity ranges.
  - **Wind Details**: Precision compass showing wind speed, gusts, and numerical direction.
  - **Sunrise & Sunset**: Position indicator tracking the sun along an arc path, including daylight length calculation.
  - **Indicators**: Humidity, Dew Point, Visibility, Pressure, and Cloud Coverage.
- ❤️ **Favorites System**: Save and remove favorite cities, cached directly to Local Storage.
- 🕒 **Recent Searches**: Retain up to 10 previous searches for quick reloading.
- 🌙 **Dark & Light Mode Toggle**: Switches color variables instantly and remembers user preferences.
- 🌡 **Temperature Units**: Instantly toggles between Celsius (°C) and Fahrenheit (°F) without extra API calls.
- 🔔 **Severe Weather Alerts**: Dynamically triggers warnings based on severe climate conditions (e.g. winds > 45km/h, temperature extremes, thunderstorms).
- 🔗 **Share Summary**: Copies a formatted text summary of current weather conditions to the clipboard with matching emojis.
- 🔄 **Auto-Refresh**: Background timer refreshes the dashboard every 10 minutes to guarantee up-to-date data.

## Folder Structure

```
Weather-Dashboard/
│
├── index.html               # Core layout, sidebar, maps, widgets
├── style.css                # Custom properties, glassmorphism, responsive grid, animations
├── script.js                # UI state, event handling, geolocation, alerts
│
├── api/
│   └── weather.js           # API integrations (Open-Meteo & OpenStreetMap Nominatim)
│
└── README.md                # Project documentation
```

## Technologies Used

1. **HTML5**: Structured semantic layout.
2. **CSS3**: Variables, Flexbox, CSS Grid, Backdrop-filters (glassmorphism), Keyframe Animations.
3. **Vanilla JavaScript (ES6+)**: Fetch API, Local Storage, Geolocation, Intl.DateTimeFormat (timezone clocks).
4. **Leaflet JS**: Interactive map engine.
5. **RainViewer Tile API**: Real-time precipitation radar overlays.
6. **Windy Embed**: Live wind and pressure maps.
7. **Lucide Icons**: SVG weather and highlight indicators.

## Running Locally

To run the project, serve the folder from a local HTTP server to avoid CORS blocks with Nominatim suggestions.

### Option 1: Python Server
In the project directory, run:
```bash
python -m http.server 8080
```
Then navigate to `http://localhost:8080` in your web browser.

### Option 2: Node.js (http-server)
If you have Node.js installed, run:
```bash
npx http-server -p 8080
```
Then open `http://localhost:8080`.
