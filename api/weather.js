/**
 * Weather Dashboard API Wrapper
 * Uses keyless public APIs:
 * - OpenStreetMap Nominatim for geocoding and search suggestions
 * - Open-Meteo Forecast API for weather data (current, hourly, 7-day)
 * - Open-Meteo Air Quality API for AQI details
 */

const NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org/search';
const WEATHER_BASE_URL = 'https://api.open-meteo.com/v1/forecast';
const AQI_BASE_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';

/**
 * Searches for location suggestions based on user query
 * Handles city, state, country, and ZIP code search
 * @param {string} query 
 * @returns {Promise<Array>} List of location results
 */
async function fetchSuggestions(query) {
    if (!query || query.trim().length < 2) return [];
    
    try {
        const url = `${NOMINATIM_BASE_URL}?q=${encodeURIComponent(query)}&format=json&addressdetails=1&limit=5&accept-language=en`;
        const response = await fetch(url, {
            headers: {
                'Accept': 'application/json',
                'User-Agent': 'WeatherDashboardApp/1.0' // Helpful for Nominatim usage policies
            }
        });
        
        if (!response.ok) {
            throw new Error('Geocoding search failed');
        }
        
        const data = await response.json();
        
        return data.map(item => {
            const addr = item.address;
            // Build a clean, readable name: e.g. "San Francisco, California, USA"
            const nameParts = [];
            if (addr.city || addr.town || addr.village || addr.suburb) {
                nameParts.push(addr.city || addr.town || addr.village || addr.suburb);
            } else if (item.display_name.split(',')[0]) {
                nameParts.push(item.display_name.split(',')[0]);
            }
            
            if (addr.state || addr.region) {
                nameParts.push(addr.state || addr.region);
            }
            
            if (addr.country) {
                nameParts.push(addr.country);
            }
            
            return {
                name: nameParts.join(', '),
                lat: parseFloat(item.lat),
                lon: parseFloat(item.lon),
                rawName: item.display_name,
                address: addr
            };
        });
    } catch (error) {
        console.error('Error fetching suggestions:', error);
        // Fallback to Open-Meteo's geocoding API if Nominatim fails or is blocked
        return fetchOpenMeteoSuggestions(query);
    }
}

/**
 * Fallback Geocoding using Open-Meteo Geocoding API
 */
async function fetchOpenMeteoSuggestions(query) {
    try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
        const response = await fetch(url);
        if (!response.ok) throw new Error('Open-Meteo Geocoding failed');
        const data = await response.json();
        if (!data.results) return [];
        
        return data.results.map(item => {
            const nameParts = [item.name];
            if (item.admin1) nameParts.push(item.admin1);
            if (item.country) nameParts.push(item.country);
            
            return {
                name: nameParts.join(', '),
                lat: item.latitude,
                lon: item.longitude,
                address: {
                    city: item.name,
                    state: item.admin1,
                    country: item.country,
                    postcode: item.postcode
                }
            };
        });
    } catch (e) {
        console.error('Fallback geocoding also failed:', e);
        return [];
    }
}

/**
 * Fetches full weather data, forecast, and AQI for a given coordinate
 * @param {number} lat 
 * @param {number} lon 
 * @returns {Promise<Object>} Formatted weather payload
 */
async function fetchWeatherData(lat, lon) {
    try {
        // Build API calls for weather and air quality in parallel
        const weatherUrl = `${WEATHER_BASE_URL}?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,visibility,dew_point_2m&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m,dew_point_2m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,rain_sum,snowfall_sum&timezone=auto`;
        
        const aqiUrl = `${AQI_BASE_URL}?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone`;

        const [weatherRes, aqiRes] = await Promise.all([
            fetch(weatherUrl),
            fetch(aqiUrl)
        ]);

        if (!weatherRes.ok) throw new Error('Failed to fetch weather data');
        if (!aqiRes.ok) throw new Error('Failed to fetch AQI data');

        const weatherData = await weatherRes.json();
        const aqiData = await aqiRes.json();

        return formatWeatherPayload(weatherData, aqiData);
    } catch (error) {
        console.error('Error fetching weather data:', error);
        throw error;
    }
}

/**
 * Formats API responses into a clean structured object for the UI
 */
function formatWeatherPayload(weather, aqi) {
    const current = weather.current;
    const daily = weather.daily;
    const hourly = weather.hourly;
    
    // Group 24 hours starting from current time or index
    const now = new Date();
    const currentHourString = now.toISOString().slice(0, 13) + ':00';
    let startIndex = hourly.time.findIndex(t => t.startsWith(currentHourString));
    if (startIndex === -1) startIndex = 0;
    
    const hourlyForecast = [];
    for (let i = startIndex; i < startIndex + 24 && i < hourly.time.length; i++) {
        hourlyForecast.push({
            time: hourly.time[i],
            temp: hourly.temperature_2m[i],
            humidity: hourly.relative_humidity_2m[i],
            pop: hourly.precipitation_probability[i], // Probability of precipitation
            code: hourly.weather_code[i],
            windSpeed: hourly.wind_speed_10m[i]
        });
    }

    // Group 7 days forecast
    const dailyForecast = [];
    for (let i = 0; i < daily.time.length; i++) {
        dailyForecast.push({
            date: daily.time[i],
            code: daily.weather_code[i],
            tempMax: daily.temperature_2m_max[i],
            tempMin: daily.temperature_2m_min[i],
            sunrise: daily.sunrise[i],
            sunset: daily.sunset[i],
            uvMax: daily.uv_index_max[i],
            popMax: daily.precipitation_probability_max[i]
        });
    }

    return {
        lat: weather.latitude,
        lon: weather.longitude,
        timezone: weather.timezone,
        elevation: weather.elevation,
        current: {
            temp: current.temperature_2m,
            feelsLike: current.apparent_temperature,
            humidity: current.relative_humidity_2m,
            pressure: current.pressure_msl,
            windSpeed: current.wind_speed_10m,
            windDir: current.wind_direction_10m,
            windGust: current.wind_gusts_10m,
            visibility: current.visibility,
            uv: current.uv_index,
            dewPoint: current.dew_point_2m,
            clouds: current.cloud_cover,
            code: current.weather_code,
            isDay: current.is_day,
            precipitation: current.precipitation,
            rain: current.rain,
            showers: current.showers,
            snowfall: current.snowfall,
            sunrise: daily.sunrise[0],
            sunset: daily.sunset[0],
            aqi: aqi.current.us_aqi,
            aqiDetails: {
                pm2_5: aqi.current.pm2_5,
                pm10: aqi.current.pm10,
                co: aqi.current.carbon_monoxide,
                no2: aqi.current.nitrogen_dioxide,
                so2: aqi.current.sulphur_dioxide,
                o3: aqi.current.ozone
            }
        },
        hourly: hourlyForecast,
        daily: dailyForecast
    };
}

// Export functions to window scope for easy inclusion in script.js
window.WeatherAPI = {
    fetchSuggestions,
    fetchWeatherData
};
