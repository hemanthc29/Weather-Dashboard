/**
 * Atmosphere - Core UI & State Controller
 */

// ==========================================
// APPLICATION STATE
// ==========================================
const state = {
    currentLocation: {
        name: 'Hyderabad, Telangana, India',
        lat: 17.3850,
        lon: 78.4867
    },
    tempUnit: 'C', // 'C' or 'F'
    theme: 'dark', // 'dark' or 'light'
    favorites: [],
    recents: [],
    weatherData: null,
    clockInterval: null,
    searchDebounceTimer: null
};

// WMO Weather Codes mapping
const WEATHER_CODE_MAP = {
    0: { name: 'Sunny', icon: 'sun', bg: 'sunny' },
    1: { name: 'Mainly Clear', icon: 'cloud-sun', bg: 'sunny' },
    2: { name: 'Partly Cloudy', icon: 'cloud-sun', bg: 'cloudy' },
    3: { name: 'Overcast', icon: 'cloudy', bg: 'cloudy' },
    45: { name: 'Foggy', icon: 'cloud-fog', bg: 'foggy' },
    48: { name: 'Depositing Rime Fog', icon: 'cloud-fog', bg: 'foggy' },
    51: { name: 'Light Drizzle', icon: 'cloud-drizzle', bg: 'rainy' },
    53: { name: 'Moderate Drizzle', icon: 'cloud-drizzle', bg: 'rainy' },
    55: { name: 'Dense Drizzle', icon: 'cloud-drizzle', bg: 'rainy' },
    56: { name: 'Light Freezing Drizzle', icon: 'cloud-snow', bg: 'snow' },
    57: { name: 'Dense Freezing Drizzle', icon: 'cloud-snow', bg: 'snow' },
    61: { name: 'Slight Rain', icon: 'cloud-rain', bg: 'rainy' },
    63: { name: 'Moderate Rain', icon: 'cloud-rain', bg: 'rainy' },
    65: { name: 'Heavy Rain', icon: 'cloud-rain', bg: 'rainy' },
    66: { name: 'Light Freezing Rain', icon: 'cloud-snow', bg: 'snow' },
    67: { name: 'Heavy Freezing Rain', icon: 'cloud-snow', bg: 'snow' },
    71: { name: 'Slight Snowfall', icon: 'snowflake', bg: 'snow' },
    73: { name: 'Moderate Snowfall', icon: 'snowflake', bg: 'snow' },
    75: { name: 'Heavy Snowfall', icon: 'snowflake', bg: 'snow' },
    77: { name: 'Snow Grains', icon: 'snowflake', bg: 'snow' },
    80: { name: 'Slight Rain Showers', icon: 'cloud-rain', bg: 'rainy' },
    81: { name: 'Moderate Rain Showers', icon: 'cloud-rain', bg: 'rainy' },
    82: { name: 'Violent Rain Showers', icon: 'cloud-rain', bg: 'rainy' },
    85: { name: 'Slight Snow Showers', icon: 'cloud-snow', bg: 'snow' },
    86: { name: 'Heavy Snow Showers', icon: 'cloud-snow', bg: 'snow' },
    95: { name: 'Thunderstorm', icon: 'cloud-lightning', bg: 'thunderstorm' },
    96: { name: 'Thunderstorm with Hail', icon: 'cloud-lightning', bg: 'thunderstorm' },
    99: { name: 'Thunderstorm with Heavy Hail', icon: 'cloud-lightning', bg: 'thunderstorm' }
};

let activeMapTab = 'radar';

// ==========================================
// ON-LOAD INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    loadSettingsFromStorage();
    initAppStyles();
    initClock();
    setupEventListeners();
    
    loadDefaultOrGeolocate();
    
    // Auto refresh every 10 mins
    setInterval(refreshWeatherData, 600000);
});

function loadSettingsFromStorage() {
    const savedTheme = localStorage.getItem('weather_dashboard_theme');
    if (savedTheme) {
        state.theme = savedTheme;
    } else {
        const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
        state.theme = prefersLight ? 'light' : 'dark';
    }

    const savedUnit = localStorage.getItem('weather_dashboard_unit');
    if (savedUnit) state.tempUnit = savedUnit;

    const savedFavorites = localStorage.getItem('weather_dashboard_favorites');
    if (savedFavorites) state.favorites = JSON.parse(savedFavorites);

    const savedRecents = localStorage.getItem('weather_dashboard_recents');
    if (savedRecents) state.recents = JSON.parse(savedRecents);

    const savedLastLocation = localStorage.getItem('weather_dashboard_last_location');
    if (savedLastLocation) state.currentLocation = JSON.parse(savedLastLocation);
}

function saveFavorites() {
    localStorage.setItem('weather_dashboard_favorites', JSON.stringify(state.favorites));
}

function saveRecents() {
    localStorage.setItem('weather_dashboard_recents', JSON.stringify(state.recents));
}

function initAppStyles() {
    document.documentElement.setAttribute('data-theme', state.theme);
    updateThemeIcon();
    
    if (state.tempUnit === 'C') {
        document.getElementById('unit-celsius').classList.add('active');
        document.getElementById('unit-fahrenheit').classList.remove('active');
    } else {
        document.getElementById('unit-fahrenheit').classList.add('active');
        document.getElementById('unit-celsius').classList.remove('active');
    }

    renderFavoritesBar();
}

function updateThemeIcon() {
    const themeIcon = document.getElementById('theme-icon');
    if (state.theme === 'light') {
        themeIcon.setAttribute('data-lucide', 'sun');
        document.getElementById('theme-toggle-btn').title = "Switch to Dark Theme";
    } else {
        themeIcon.setAttribute('data-lucide', 'moon');
        document.getElementById('theme-toggle-btn').title = "Switch to Light Theme";
    }
    lucide.createIcons();
}

function initClock() {
    if (state.clockInterval) clearInterval(state.clockInterval);
    
    const clockElement = document.getElementById('local-time-clock');
    
    const updateTime = () => {
        const now = new Date();
        const timezone = state.weatherData ? state.weatherData.timezone : 'UTC';
        
        try {
            const formatter = new Intl.DateTimeFormat([], {
                timeZone: timezone,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true
            });
            clockElement.textContent = formatter.format(now);
        } catch (e) {
            clockElement.textContent = now.toLocaleTimeString();
        }
    };
    
    updateTime();
    state.clockInterval = setInterval(updateTime, 1000);
}

function loadDefaultOrGeolocate() {
    const hasLastLoc = localStorage.getItem('weather_dashboard_last_location');
    if (hasLastLoc) {
        loadWeatherForLocation(state.currentLocation);
    } else {
        triggerGeolocation();
    }
}

// ==========================================
// GEOLOCATION API
// ==========================================
function triggerGeolocation() {
    showLoading(true);
    if (!navigator.geolocation) {
        showToast("Geolocation is not supported by your browser.", "error");
        loadWeatherForLocation(state.currentLocation);
        return;
    }

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;
            
            try {
                const revGeoUrl = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=en`;
                const res = await fetch(revGeoUrl, {
                    headers: { 'User-Agent': 'WeatherDashboardApp/1.0' }
                });
                let cityName = 'Current Location';
                if (res.ok) {
                    const data = await res.json();
                    const addr = data.address;
                    cityName = addr.city || addr.town || addr.village || addr.suburb || addr.state || 'Current Location';
                    if (addr.country) {
                        cityName += `, ${addr.country}`;
                    }
                }
                
                const locObj = { name: cityName, lat, lon };
                loadWeatherForLocation(locObj);
                showToast("Location synchronized successfully!", "success");
            } catch (err) {
                loadWeatherForLocation({ name: 'My Location', lat, lon });
            }
        },
        (error) => {
            let msg = "Geolocation permission denied. Loading fallback city.";
            if (error.code === error.POSITION_UNAVAILABLE) msg = "Position unavailable. Fallback city loaded.";
            if (error.code === error.TIMEOUT) msg = "Geolocation timeout. Fallback city loaded.";
            showToast(msg, "info");
            loadWeatherForLocation(state.currentLocation);
        },
        { timeout: 8000 }
    );
}

// ==========================================
// CORE LOADING LOGIC
// ==========================================
async function loadWeatherForLocation(locObj) {
    showLoading(true);
    try {
        state.currentLocation = locObj;
        localStorage.setItem('weather_dashboard_last_location', JSON.stringify(locObj));

        // API Fetch
        const data = await WeatherAPI.fetchWeatherData(locObj.lat, locObj.lon);
        state.weatherData = data;

        // Render sections
        renderCurrentWeather();
        renderHourlyForecast();
        renderDailyForecast();
        renderHighlights();
        renderAlerts();
        
        syncMapCoordinates(locObj.lat, locObj.lon);

        initClock();
        updateGreeting(data.timezone);
        updateFavoriteButtonState();
        addToRecentSearches(locObj);

        showLoading(false);
    } catch (error) {
        showLoading(false);
        showToast("Error retrieving weather payload.", "error");
        console.error(error);
    }
}

function refreshWeatherData() {
    const refreshIcon = document.getElementById('refresh-icon');
    refreshIcon.classList.add('spinning');
    
    loadWeatherForLocation(state.currentLocation)
        .then(() => {
            setTimeout(() => {
                refreshIcon.classList.remove('spinning');
                showToast("Weather updated successfully!", "success");
            }, 600);
        })
        .catch(() => {
            refreshIcon.classList.remove('spinning');
        });
}

function showLoading(visible) {
    const overlay = document.getElementById('loading-spinner-overlay');
    if (visible) overlay.classList.remove('hidden');
    else overlay.classList.add('hidden');
}

function updateGreeting(timezone) {
    const greetingText = document.getElementById('greeting-text');
    
    const now = new Date();
    let hour = now.getHours();
    try {
        const hourString = now.toLocaleTimeString('en-US', { timeZone: timezone, hour12: false, hour: 'numeric' });
        hour = parseInt(hourString);
    } catch(e){}

    let greeting = 'Good Day ☀️';
    if (hour >= 5 && hour < 12) greeting = 'Good Morning ☀️';
    else if (hour >= 12 && hour < 17) greeting = 'Good Afternoon 🌤';
    else if (hour >= 17 && hour < 21) greeting = 'Good Evening 🌇';
    else greeting = 'Good Night 🌙';
    
    greetingText.textContent = greeting;
}

function formatTemp(celsius) {
    if (state.tempUnit === 'F') return Math.round((celsius * 9) / 5 + 32);
    return Math.round(celsius);
}

function getWeatherDetails(code, isDay = 1) {
    const match = WEATHER_CODE_MAP[code] || { name: 'Unknown', icon: 'help-circle', bg: 'sunny' };
    
    let bg = match.bg;
    let icon = match.icon;
    if (isDay === 0) {
        if (bg === 'sunny') bg = 'night';
        if (icon === 'sun') icon = 'moon';
        if (icon === 'cloud-sun') icon = 'cloud-moon';
    }
    
    return { name: match.name, icon: icon, bg: bg };
}

// ==========================================
// CARDS RENDERING LOGIC
// ==========================================

// 1. Current conditions Card
function renderCurrentWeather() {
    const cur = state.weatherData.current;
    const details = getWeatherDetails(cur.code, cur.isDay);
    
    // Body background category
    document.body.className = `bg-${details.bg}`;
    
    const parts = state.currentLocation.name.split(', ');
    document.getElementById('location-name').textContent = parts[0];
    document.getElementById('location-country').textContent = parts.slice(1).join(', ') || '--';
    
    document.getElementById('weather-description-pill').textContent = details.name;
    document.getElementById('current-temp-val').textContent = formatTemp(cur.temp);
    document.getElementById('display-temp-unit').textContent = `°${state.tempUnit}`;
    
    document.getElementById('feels-like-text').textContent = `Feels like: ${formatTemp(cur.feelsLike)}°`;
    
    const today = state.weatherData.daily[0];
    document.getElementById('temp-extremes-text').textContent = `H: ${formatTemp(today.tempMax)}°  L: ${formatTemp(today.tempMin)}°`;

    const graphicContainer = document.getElementById('current-weather-graphic');
    graphicContainer.innerHTML = `<i data-lucide="${details.icon}" class="large-weather-icon"></i>`;

    spawnWeatherParticles(details.bg);
    lucide.createIcons();
}

function spawnWeatherParticles(bgClass) {
    const container = document.getElementById('weather-animation-container');
    container.innerHTML = ''; 

    if (bgClass === 'rainy') {
        for (let i = 0; i < 20; i++) {
            const drop = document.createElement('div');
            drop.className = 'rain-drop';
            drop.style.left = Math.random() * 100 + '%';
            drop.style.top = Math.random() * -10 + 'px';
            drop.style.animationDuration = 0.5 + Math.random() * 0.4 + 's';
            drop.style.animationDelay = Math.random() * 2 + 's';
            container.appendChild(drop);
        }
    } else if (bgClass === 'snow') {
        for (let i = 0; i < 15; i++) {
            const flake = document.createElement('div');
            flake.className = 'snow-flake';
            flake.style.left = Math.random() * 100 + '%';
            flake.style.top = Math.random() * -10 + 'px';
            const size = 2 + Math.random() * 3;
            flake.style.width = size + 'px';
            flake.style.height = size + 'px';
            flake.style.animationDuration = 2 + Math.random() * 2 + 's';
            flake.style.animationDelay = Math.random() * 2 + 's';
            container.appendChild(flake);
        }
    } else if (bgClass === 'thunderstorm') {
        const flash = document.createElement('div');
        flash.className = 'lightning-flash';
        container.appendChild(flash);

        for (let i = 0; i < 15; i++) {
            const drop = document.createElement('div');
            drop.className = 'rain-drop';
            drop.style.left = Math.random() * 100 + '%';
            drop.style.top = Math.random() * -10 + 'px';
            drop.style.animationDuration = 0.4 + Math.random() * 0.4 + 's';
            drop.style.animationDelay = Math.random() * 2 + 's';
            container.appendChild(drop);
        }
    } else if (bgClass === 'sunny') {
        const glow = document.createElement('div');
        glow.className = 'sunny-glow';
        container.appendChild(glow);
    } else if (bgClass === 'cloudy') {
        for (let i = 0; i < 2; i++) {
            const cloud = document.createElement('div');
            cloud.className = 'drifting-cloud';
            cloud.style.top = 10 + Math.random() * 60 + 'px';
            cloud.style.width = 50 + Math.random() * 40 + 'px';
            cloud.style.height = 14 + Math.random() * 8 + 'px';
            cloud.style.animationDuration = 15 + Math.random() * 10 + 's';
            cloud.style.animationDelay = Math.random() * -15 + 's';
            container.appendChild(cloud);
        }
    } else if (bgClass === 'foggy') {
        const fog = document.createElement('div');
        fog.className = 'fog-layer';
        container.appendChild(fog);
    }
}

// 2. Hourly grid list
function renderHourlyForecast() {
    const listContainer = document.getElementById('hourly-list-container');
    listContainer.innerHTML = '';

    state.weatherData.hourly.forEach((hour) => {
        const timeObj = new Date(hour.time);
        let hourLabel = timeObj.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
        
        const now = new Date();
        if (timeObj.getHours() === now.getHours() && timeObj.getDate() === now.getDate()) {
            hourLabel = 'Now';
        }

        const details = getWeatherDetails(hour.code, 1);
        
        const card = document.createElement('div');
        card.className = 'hourly-card';
        card.innerHTML = `
            <span class="hourly-time">${hourLabel}</span>
            <i data-lucide="${details.icon}" class="hourly-icon" title="${details.name}"></i>
            <span class="hourly-temp">${formatTemp(hour.temp)}°</span>
            <span class="hourly-pop" ${hour.pop > 0 ? '' : 'style="opacity: 0;"'}>
                <i data-lucide="cloud-rain"></i>${hour.pop}%
            </span>
            <span class="hourly-wind">${Math.round(hour.windSpeed)} km/h</span>
        `;
        listContainer.appendChild(card);
    });

    lucide.createIcons();
}

// 3. 7-Day Forecast rows with Apple style slider indicators
function renderDailyForecast() {
    const container = document.getElementById('daily-list-container');
    container.innerHTML = '';

    const tempsMax = state.weatherData.daily.map(d => d.tempMax);
    const tempsMin = state.weatherData.daily.map(d => d.tempMin);
    const globalMax = Math.max(...tempsMax);
    const globalMin = Math.min(...tempsMin);
    const totalDiff = globalMax - globalMin || 1;

    state.weatherData.daily.forEach((day, index) => {
        const dateObj = new Date(day.date);
        let dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' });
        if (index === 0) dayName = 'Today';

        const details = getWeatherDetails(day.code, 1);

        const rangeMinPct = ((day.tempMin - globalMin) / totalDiff) * 100;
        const rangeMaxPct = ((day.tempMax - globalMin) / totalDiff) * 100;
        const fillWidth = rangeMaxPct - rangeMinPct;

        const row = document.createElement('div');
        row.className = 'daily-row';
        row.innerHTML = `
            <span class="daily-day">${dayName}</span>
            <div class="daily-desc-col">
                <i data-lucide="${details.icon}" class="daily-row-icon"></i>
                <span class="daily-desc-text">${details.name}</span>
            </div>
            <div class="daily-temp-bar-col">
                <span class="daily-temp-min">${formatTemp(day.tempMin)}°</span>
                <div class="daily-temp-slider">
                    <div class="daily-temp-slider-fill" style="left: ${rangeMinPct}%; width: ${fillWidth}%"></div>
                </div>
                <span class="daily-temp-max">${formatTemp(day.tempMax)}°</span>
            </div>
        `;
        container.appendChild(row);
    });

    lucide.createIcons();
}

// 4. Highlight cards indicators
function renderHighlights() {
    const cur = state.weatherData.current;
    
    // A. AQI
    const aqiVal = document.getElementById('aqi-val');
    const aqiDesc = document.getElementById('aqi-desc');
    const aqiFill = document.getElementById('aqi-progress');
    
    aqiVal.textContent = cur.aqi || '--';
    
    let statusText = 'Unknown';
    let fillClass = '#64748b';
    let progressPercent = 0;
    
    if (cur.aqi) {
        progressPercent = Math.min((cur.aqi / 300) * 100, 100);
        if (cur.aqi <= 50) {
            statusText = 'Good';
            fillClass = '#10b981';
        } else if (cur.aqi <= 100) {
            statusText = 'Moderate';
            fillClass = '#eab308';
        } else if (cur.aqi <= 150) {
            statusText = 'Sensitive';
            fillClass = '#f97316';
        } else {
            statusText = 'Hazardous';
            fillClass = '#ef4444';
        }
    }
    
    aqiDesc.textContent = statusText;
    aqiFill.style.width = `${progressPercent}%`;
    aqiFill.style.backgroundColor = fillClass;
    
    document.getElementById('aqi-pm25').textContent = cur.aqiDetails.pm2_5 ? Math.round(cur.aqiDetails.pm2_5) : '--';
    document.getElementById('aqi-pm10').textContent = cur.aqiDetails.pm10 ? Math.round(cur.aqiDetails.pm10) : '--';
    document.getElementById('aqi-no2').textContent = cur.aqiDetails.no2 ? Math.round(cur.aqiDetails.no2) : '--';
    document.getElementById('aqi-o3').textContent = cur.aqiDetails.o3 ? Math.round(cur.aqiDetails.o3) : '--';

    // B. UV Index
    const uvVal = document.getElementById('uv-val');
    const uvDesc = document.getElementById('uv-desc');
    const uvFill = document.getElementById('uv-gauge-fill');
    
    const uv = cur.uv || 0;
    uvVal.textContent = Math.round(uv * 10) / 10;
    
    let uvStatus = 'Low';
    if (uv >= 3 && uv < 6) uvStatus = 'Moderate';
    else if (uv >= 6 && uv < 8) uvStatus = 'High';
    else if (uv >= 8 && uv < 11) uvStatus = 'Very High';
    else if (uv >= 11) uvStatus = 'Extreme';
    
    uvDesc.textContent = uvStatus;
    
    const uvOffset = 126 - (Math.min(uv, 11) / 11) * 126;
    uvFill.style.strokeDashoffset = uvOffset;

    // C. Wind
    document.getElementById('wind-speed-val').textContent = `${Math.round(cur.windSpeed)} km/h`;
    document.getElementById('wind-gust-val').textContent = cur.windGust ? `${Math.round(cur.windGust)} km/h` : '--';
    document.getElementById('wind-dir-val').textContent = `${cur.windDir}°`;
    document.getElementById('compass-arrow').style.transform = `rotate(${cur.windDir}deg)`;

    // D. Sunrise/Sunset
    const parseTime = (isoString) => {
        if (!isoString) return { date: new Date(), timeStr: '--:--' };
        const d = new Date(isoString);
        return { date: d, timeStr: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }) };
    };

    const rise = parseTime(cur.sunrise);
    const set = parseTime(cur.sunset);
    
    document.getElementById('sunrise-time-val').textContent = rise.timeStr;
    document.getElementById('sunset-time-val').textContent = set.timeStr;

    const diffMs = set.date - rise.date;
    if (diffMs > 0) {
        const diffHrs = Math.floor(diffMs / 3600000);
        const diffMins = Math.round((diffMs % 3600000) / 60000);
        document.getElementById('day-length-val').textContent = `Day length: ${diffHrs}h ${diffMins}m`;

        const now = new Date();
        const totalDuration = set.date - rise.date;
        const currentProgress = now - rise.date;
        
        let cx = 10, cy = 55;
        if (currentProgress > 0 && currentProgress < totalDuration) {
            const t = currentProgress / totalDuration;
            cx = (1-t)*(1-t)*10 + 2*(1-t)*t*60 + t*t*110;
            cy = (1-t)*(1-t)*55 + 2*(1-t)*t*5 + t*t*55;
        } else if (now > set.date) {
            cx = 110; cy = 55;
        }
        document.getElementById('sun-arc-indicator').setAttribute('cx', cx);
        document.getElementById('sun-arc-indicator').setAttribute('cy', cy);
    } else {
        document.getElementById('day-length-val').textContent = 'Day length: --';
    }

    // E. Humidity & Dew Point
    document.getElementById('humidity-val').textContent = cur.humidity;
    document.getElementById('dew-point-val').textContent = `${formatTemp(cur.dewPoint)}°${state.tempUnit}`;

    // F. Metrics & Rain Volume
    const visKm = cur.visibility / 1000;
    document.getElementById('visibility-val').textContent = (Math.round(visKm * 10) / 10);
    document.getElementById('pressure-val').textContent = Math.round(cur.pressure);
    document.getElementById('clouds-val').textContent = cur.clouds;
    
    const todayForecast = state.weatherData.daily[0];
    document.getElementById('precip-prob-val').textContent = `${todayForecast.popMax || 0}%`;
    document.getElementById('rain-vol-val').textContent = cur.rain ? `${cur.rain}mm` : '0mm';
    document.getElementById('snow-vol-val').textContent = cur.snowfall ? `${cur.snowfall}cm` : '0cm';
}

function renderAlerts() {
    const cur = state.weatherData.current;
    const alertBanner = document.getElementById('weather-alerts-banner');
    const alertMsg = document.getElementById('alert-message');
    
    let activeAlert = null;
    if (cur.windSpeed > 45) {
        activeAlert = "High Wind Warning: Speeds exceed 45 km/h. Secure loose objects.";
    } else if (cur.temp > 38) {
        activeAlert = "Extreme Heat Advisory: High temperatures detected. Keep hydrated.";
    } else if (cur.temp < 0) {
        activeAlert = "Freeze Warning: Temperatures below freezing point. Cover outdoor pipes.";
    } else if (cur.code === 95 || cur.code === 96 || cur.code === 99) {
        activeAlert = "Severe Thunderstorm Alert: Take shelter immediately.";
    } else if (cur.rain > 12) {
        activeAlert = "Heavy Rainfall Warning: Avoid low-lying zones.";
    } else if (cur.aqi > 150) {
        activeAlert = "Poor Air Quality: Limit outdoor activities.";
    }

    if (activeAlert) {
        alertMsg.textContent = activeAlert;
        alertBanner.classList.remove('hidden');
    } else {
        alertBanner.classList.add('hidden');
    }
}

// ==========================================
// MAP TRACKER LOGIC
// ==========================================
let leafletMap = null;
let leafletMarker = null;
let radarTileLayer = null;

function syncMapCoordinates(lat, lon) {
    if (!leafletMap) {
        leafletMap = L.map('leaflet-map', {
            zoomControl: false,
            attributionControl: false
        }).setView([lat, lon], 9);
        
        L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
            maxZoom: 19
        }).addTo(leafletMap);

        leafletMarker = L.marker([lat, lon]).addTo(leafletMap);
        L.control.zoom({ position: 'bottomright' }).addTo(leafletMap);
    } else {
        leafletMap.setView([lat, lon], 9);
        leafletMarker.setLatLng([lat, lon]);
    }

    updateRainViewerLayer();

    const windyIframe = document.getElementById('windy-iframe');
    windyIframe.src = `https://embed.windy.com/embed2.html?lat=${lat}&lon=${lon}&zoom=5&level=surface&overlay=wind&menu=&message=&marker=&calendar=&pressure=&type=map&location=coordinates&detail=&detailLat=${lat}&detailLon=${lon}&metricWind=default&metricTemp=default&radarRange=-1`;
}

async function updateRainViewerLayer() {
    if (!leafletMap) return;
    try {
        if (radarTileLayer) leafletMap.removeLayer(radarTileLayer);
        
        const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
        if (!res.ok) throw new Error();
        const data = await res.json();
        
        if (data.radar && data.radar.past && data.radar.past.length > 0) {
            const time = data.radar.past[data.radar.past.length - 1].time;
            radarTileLayer = L.tileLayer(`https://tilecache.rainviewer.com/v2/radar/${time}/256/{z}/{x}/{y}/2/1_1.png`, {
                opacity: 0.6,
                maxZoom: 19
            });
            radarTileLayer.addTo(leafletMap);
        }
    } catch (e) {
        console.warn("Radar tile overlay error", e);
    }
}

// ==========================================
// SEARCH & EVENTS BINDING
// ==========================================
function setupEventListeners() {
    const searchInput = document.getElementById('search-input');
    const suggestionsList = document.getElementById('suggestions-list');

    // Input autocomplete
    searchInput.addEventListener('input', (e) => {
        clearTimeout(state.searchDebounceTimer);
        const val = e.target.value;
        
        if (val.trim().length === 0) {
            renderRecentSearchesInDropdown();
            return;
        }

        if (val.trim().length < 2) {
            suggestionsList.classList.add('hidden');
            return;
        }

        state.searchDebounceTimer = setTimeout(async () => {
            const suggestions = await WeatherAPI.fetchSuggestions(val);
            renderSuggestions(suggestions);
        }, 300);
    });

    // Autocomplete dropdown triggers when focusing input
    searchInput.addEventListener('focus', () => {
        if (searchInput.value.trim().length === 0) {
            renderRecentSearchesInDropdown();
        }
    });

    // Enter Key Search
    searchInput.addEventListener('keydown', async (e) => {
        if (e.key === 'Enter') {
            const val = searchInput.value;
            if (val.trim().length < 2) return;
            
            const firstSuggestion = suggestionsList.querySelector('.suggestion-item');
            if (firstSuggestion) {
                firstSuggestion.click();
            } else {
                showLoading(true);
                const results = await WeatherAPI.fetchSuggestions(val);
                if (results && results.length > 0) {
                    loadWeatherForLocation(results[0]);
                    suggestionsList.classList.add('hidden');
                    searchInput.value = '';
                } else {
                    showLoading(false);
                    showToast("City or zip code not found.", "error");
                }
            }
        }
    });

    // Click outside popover close
    document.addEventListener('click', (e) => {
        if (!searchInput.contains(e.target) && !suggestionsList.contains(e.target)) {
            suggestionsList.classList.add('hidden');
        }
    });

    document.getElementById('geo-btn').addEventListener('click', triggerGeolocation);
    document.getElementById('refresh-btn').addEventListener('click', refreshWeatherData);
    document.getElementById('unit-celsius').addEventListener('click', () => toggleUnit('C'));
    document.getElementById('unit-fahrenheit').addEventListener('click', () => toggleUnit('F'));
    document.getElementById('theme-toggle-btn').addEventListener('click', toggleTheme);
    document.getElementById('add-favorite-btn').addEventListener('click', toggleFavoriteState);
    document.getElementById('close-alert-btn').addEventListener('click', () => {
        document.getElementById('weather-alerts-banner').classList.add('hidden');
    });
    document.getElementById('share-btn').addEventListener('click', copyShareSummary);
    document.getElementById('map-layer-radar').addEventListener('click', () => toggleMapTab('radar'));
    document.getElementById('map-layer-windy').addEventListener('click', () => toggleMapTab('windy'));
}

function renderSuggestions(list) {
    const dropdown = document.getElementById('suggestions-list');
    dropdown.innerHTML = '';
    
    if (list.length === 0) {
        dropdown.classList.add('hidden');
        return;
    }

    dropdown.innerHTML = `<div class="suggestion-header">Suggestions</div>`;

    list.forEach(item => {
        const el = document.createElement('div');
        el.className = 'suggestion-item';
        el.innerHTML = `
            <i data-lucide="map-pin" class="suggestion-icon"></i>
            <span>${item.name}</span>
        `;
        el.addEventListener('click', () => {
            loadWeatherForLocation(item);
            dropdown.classList.add('hidden');
            document.getElementById('search-input').value = '';
        });
        dropdown.appendChild(el);
    });

    dropdown.classList.remove('hidden');
    lucide.createIcons();
}

function renderRecentSearchesInDropdown() {
    const dropdown = document.getElementById('suggestions-list');
    dropdown.innerHTML = '';
    
    if (state.recents.length === 0) {
        dropdown.classList.add('hidden');
        return;
    }

    dropdown.innerHTML = `<div class="suggestion-header">Recent Searches</div>`;

    state.recents.forEach(city => {
        const el = document.createElement('div');
        el.className = 'suggestion-item';
        el.innerHTML = `
            <i data-lucide="history" class="suggestion-icon"></i>
            <span>${city.name.split(',')[0]}</span>
        `;
        el.addEventListener('click', () => {
            loadWeatherForLocation(city);
            dropdown.classList.add('hidden');
            document.getElementById('search-input').value = '';
        });
        dropdown.appendChild(el);
    });

    dropdown.classList.remove('hidden');
    lucide.createIcons();
}

function toggleUnit(unit) {
    if (state.tempUnit === unit) return;
    
    state.tempUnit = unit;
    localStorage.setItem('weather_dashboard_unit', unit);
    
    document.getElementById('unit-celsius').classList.toggle('active', unit === 'C');
    document.getElementById('unit-fahrenheit').classList.toggle('active', unit === 'F');

    if (state.weatherData) {
        renderCurrentWeather();
        renderHourlyForecast();
        renderDailyForecast();
        renderHighlights();
    }
}

function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem('weather_dashboard_theme', state.theme);
    updateThemeIcon();
    
    showToast(`Theme updated to ${state.theme}!`, "info");
}

// ==========================================
// FAVORITES BAR IN HEADER
// ==========================================
function updateFavoriteButtonState() {
    const isFav = state.favorites.some(f => isSameCoord(f.lat, f.lon, state.currentLocation.lat, state.currentLocation.lon));
    const icon = document.querySelector('.favorite-star-icon');
    if (isFav) {
        icon.classList.add('active');
        document.getElementById('add-favorite-btn').title = "Remove from favorites";
    } else {
        icon.classList.remove('active');
        document.getElementById('add-favorite-btn').title = "Add to favorites";
    }
}

function toggleFavoriteState() {
    const isFav = state.favorites.some(f => isSameCoord(f.lat, f.lon, state.currentLocation.lat, state.currentLocation.lon));
    
    if (isFav) {
        state.favorites = state.favorites.filter(f => !isSameCoord(f.lat, f.lon, state.currentLocation.lat, state.currentLocation.lon));
        showToast(`${state.currentLocation.name.split(',')[0]} removed from favorites.`, "info");
    } else {
        state.favorites.push({
            name: state.currentLocation.name,
            lat: state.currentLocation.lat,
            lon: state.currentLocation.lon
        });
        showToast(`${state.currentLocation.name.split(',')[0]} added to favorites!`, "success");
    }

    saveFavorites();
    updateFavoriteButtonState();
    renderFavoritesBar();
}

function renderFavoritesBar() {
    const bar = document.getElementById('favorites-bar');
    bar.innerHTML = '';

    if (state.favorites.length === 0) {
        bar.innerHTML = `<span style="font-size: 0.75rem; color: var(--text-muted); opacity: 0.7;">No favorites</span>`;
        return;
    }

    state.favorites.forEach(city => {
        const pill = document.createElement('div');
        pill.className = 'favorite-pill';
        pill.innerHTML = `
            <span>${city.name.split(',')[0]}</span>
            <button class="favorite-pill-remove" title="Remove">&times;</button>
        `;
        
        pill.addEventListener('click', (e) => {
            if (e.target.classList.contains('favorite-pill-remove')) {
                e.stopPropagation();
                state.favorites = state.favorites.filter(f => !isSameCoord(city.lat, city.lon, f.lat, f.lon));
                saveFavorites();
                renderFavoritesBar();
                updateFavoriteButtonState();
                showToast("Removed from favorites.", "info");
                return;
            }
            loadWeatherForLocation(city);
        });

        bar.appendChild(pill);
    });
}

function isSameCoord(lat1, lon1, lat2, lon2) {
    return Math.abs(lat1 - lat2) < 0.01 && Math.abs(lon1 - lon2) < 0.01;
}

// ==========================================
// RECENT SEARCHES
// ==========================================
function addToRecentSearches(locObj) {
    state.recents = state.recents.filter(r => !isSameCoord(r.lat, r.lon, locObj.lat, locObj.lon));
    state.recents.unshift(locObj);
    if (state.recents.length > 8) {
        state.recents.pop();
    }
    saveRecents();
}

// ==========================================
// MAP TAB TOGGLE
// ==========================================
function toggleMapTab(tab) {
    if (activeMapTab === tab) return;
    activeMapTab = tab;

    document.getElementById('map-layer-radar').classList.toggle('active', tab === 'radar');
    document.getElementById('map-layer-windy').classList.toggle('active', tab === 'windy');

    const leafletEl = document.getElementById('leaflet-map');
    const windyEl = document.getElementById('windy-widget-container');

    if (tab === 'radar') {
        leafletEl.classList.remove('hidden');
        windyEl.classList.add('hidden');
        if (leafletMap) {
            setTimeout(() => leafletMap.invalidateSize(), 50);
        }
    } else {
        leafletEl.classList.add('hidden');
        windyEl.classList.remove('hidden');
    }
}

// ==========================================
// SHARE SYSTEM
// ==========================================
function copyShareSummary() {
    if (!state.weatherData) return;
    
    const cur = state.weatherData.current;
    const details = getWeatherDetails(cur.code, cur.isDay);
    const tempStr = `${formatTemp(cur.temp)}°${state.tempUnit}`;
    
    const text = `📍 ${state.currentLocation.name}\n${details.name} ${getEmojiForIcon(details.icon)}\n🌡 Temp: ${tempStr} (Feels: ${formatTemp(cur.feelsLike)}°${state.tempUnit})\n💧 Humidity: ${cur.humidity}%\n💨 Wind: ${Math.round(cur.windSpeed)} km/h\n🛡 AQI: ${cur.aqi || '--'}\n\nShared via Atmosphere Weather 🌤`;

    navigator.clipboard.writeText(text)
        .then(() => {
            showToast("Weather summary copied to clipboard!", "success");
        })
        .catch(() => {
            showToast("Failed to copy summary.", "error");
        });
}

function getEmojiForIcon(icon) {
    if (icon.includes('sun')) return '☀️';
    if (icon.includes('rain')) return '🌧';
    if (icon.includes('lightning')) return '⛈';
    if (icon.includes('snow') || icon.includes('flake')) return '❄️';
    if (icon.includes('cloud')) return '☁️';
    if (icon.includes('fog')) return '🌫';
    return '🌤';
}

// ==========================================
// TOAST NOTIFICATIONS
// ==========================================
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconName = 'info';
    if (type === 'success') iconName = 'check-circle';
    if (type === 'error') iconName = 'alert-octagon';
    
    toast.innerHTML = `
        <i data-lucide="${iconName}" class="toast-icon"></i>
        <span class="toast-message">${message}</span>
    `;
    
    container.appendChild(toast);
    lucide.createIcons();

    setTimeout(() => {
        toast.remove();
    }, 4000);
}
