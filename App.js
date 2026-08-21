import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StatusBar,
  Alert,
  Platform,
} from 'react-native';
import * as Location from 'expo-location';

// ---- Weather code -> description + emoji (Open-Meteo WMO codes) ----
const WEATHER_MAP = {
  0: { text: 'Clear Sky', icon: '☀️' },
  1: { text: 'Mainly Clear', icon: '🌤️' },
  2: { text: 'Partly Cloudy', icon: '⛅' },
  3: { text: 'Overcast', icon: '☁️' },
  45: { text: 'Fog', icon: '🌫️' },
  48: { text: 'Rime Fog', icon: '🌫️' },
  51: { text: 'Light Drizzle', icon: '🌦️' },
  53: { text: 'Drizzle', icon: '🌦️' },
  55: { text: 'Heavy Drizzle', icon: '🌧️' },
  61: { text: 'Light Rain', icon: '🌦️' },
  63: { text: 'Rain', icon: '🌧️' },
  65: { text: 'Heavy Rain', icon: '🌧️' },
  71: { text: 'Light Snow', icon: '🌨️' },
  73: { text: 'Snow', icon: '❄️' },
  75: { text: 'Heavy Snow', icon: '❄️' },
  80: { text: 'Rain Showers', icon: '🌦️' },
  81: { text: 'Rain Showers', icon: '🌧️' },
  82: { text: 'Violent Showers', icon: '⛈️' },
  95: { text: 'Thunderstorm', icon: '⛈️' },
  96: { text: 'Thunderstorm w/ Hail', icon: '⛈️' },
  99: { text: 'Thunderstorm w/ Hail', icon: '⛈️' },
};

function getWeatherInfo(code) {
  return WEATHER_MAP[code] || { text: 'Unknown', icon: '🌡️' };
}

function cToF(c) {
  return (c * 9) / 5 + 32;
}

export default function App() {
  const [city, setCity] = useState('');
  const [placeName, setPlaceName] = useState('');
  const [weather, setWeather] = useState(null); // {temp, code, wind, humidity}
  const [unit, setUnit] = useState('C'); // 'C' or 'F'
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastCoords, setLastCoords] = useState(null); // remember for refresh

  const fetchWeatherByCoords = useCallback(async (lat, lon, label) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`;
      const res = await fetch(url);
      const data = await res.json();

      if (!data.current) {
        throw new Error('No weather data found');
      }

      setWeather({
        temp: data.current.temperature_2m,
        code: data.current.weather_code,
        wind: data.current.wind_speed_10m,
        humidity: data.current.relative_humidity_2m,
      });
      setLastCoords({ lat, lon, label });
      if (label) setPlaceName(label);
    } catch (err) {
      setErrorMsg('There was a problem loading the weather. Please try again.');
      setWeather(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSearch = useCallback(async () => {
    if (!city.trim()) {
      Alert.alert('Enter the city name first.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        city.trim()
      )}&count=1&language=en&format=json`;
      const geoRes = await fetch(geoUrl);
      const geoData = await geoRes.json();

      if (!geoData.results || geoData.results.length === 0) {
        setErrorMsg('City not found. Please check the name.');
        setWeather(null);
        setLoading(false);
        return;
      }

      const place = geoData.results[0];
      const label = `${place.name}${place.country ? ', ' + place.country : ''}`;
      await fetchWeatherByCoords(place.latitude, place.longitude, label);
    } catch (err) {
      setErrorMsg('Something went wrong. Please check your internet connection.');
      setLoading(false);
    }
  }, [city, fetchWeatherByCoords]);

  const handleUseLocation = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setErrorMsg('Location permission is required.');
        setLoading(false);
        return;
      }
      let loc = await Location.getCurrentPositionAsync({});
      await fetchWeatherByCoords(
        loc.coords.latitude,
        loc.coords.longitude,
        'My Location'
      );
    } catch (err) {
      setErrorMsg('There was a problem getting your location.');
      setLoading(false);
    }
  }, [fetchWeatherByCoords]);

  const handleRefresh = useCallback(() => {
    if (lastCoords) {
      fetchWeatherByCoords(lastCoords.lat, lastCoords.lon, lastCoords.label);
    } else {
      Alert.alert('Search a city first', 'Please search for a city before refreshing.');
    }
  }, [lastCoords, fetchWeatherByCoords]);

  const toggleUnit = () => {
    setUnit((prev) => (prev === 'C' ? 'F' : 'C'));
  };

  const displayTemp = () => {
    if (!weather) return null;
    const t = unit === 'C' ? weather.temp : cToF(weather.temp);
    return `${Math.round(t)}°${unit}`;
  };

  const info = weather ? getWeatherInfo(weather.code) : null;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>🌦️ Weather App</Text>
        <Text style={styles.subtitle}>Search your city or use your location</Text>

        {/* Search Bar */}
        <View style={styles.searchRow}>
          <TextInput
            style={styles.input}
            placeholder="Enter city name (e.g. Lahore)"
            placeholderTextColor="#9aa5b1"
            value={city}
            onChangeText={setCity}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
          <TouchableOpacity style={styles.searchBtn} onPress={handleSearch} activeOpacity={0.7}>
            <Text style={styles.searchBtnText}>🔍</Text>
          </TouchableOpacity>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.locationBtn]}
            onPress={handleUseLocation}
            activeOpacity={0.7}
          >
            <Text style={styles.actionBtnText}>📍 My Location</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.refreshBtn]}
            onPress={handleRefresh}
            activeOpacity={0.7}
          >
            <Text style={styles.actionBtnText}>🔄 Refresh</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.unitBtn]}
            onPress={toggleUnit}
            activeOpacity={0.7}
          >
            <Text style={styles.actionBtnText}>°{unit === 'C' ? 'C → F' : 'F → C'}</Text>
          </TouchableOpacity>
        </View>

        {/* Loading */}
        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#ffffff" />
            <Text style={styles.loadingText}>Loading...</Text>
          </View>
        )}

        {/* Error */}
        {!!errorMsg && !loading && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
          </View>
        )}

        {/* Weather Card */}
        {weather && !loading && (
          <View style={styles.weatherCard}>
            {!!placeName && <Text style={styles.placeName}>{placeName}</Text>}
            <Text style={styles.weatherIcon}>{info.icon}</Text>
            <Text style={styles.tempText}>{displayTemp()}</Text>
            <Text style={styles.conditionText}>{info.text}</Text>

            <View style={styles.detailsRow}>
              <View style={styles.detailBox}>
                <Text style={styles.detailLabel}>💧 Humidity</Text>
                <Text style={styles.detailValue}>{weather.humidity}%</Text>
              </View>
              <View style={styles.detailDivider} />
              <View style={styles.detailBox}>
                <Text style={styles.detailLabel}>💨 Wind</Text>
                <Text style={styles.detailValue}>{Math.round(weather.wind)} km/h</Text>
              </View>
            </View>
          </View>
        )}

        {!weather && !loading && !errorMsg && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>
              👆 Search for a city or use your location to view the weather
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1e3c72',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 70 : 50,
    paddingBottom: 40,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#c5d0e6',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 24,
  },
  searchRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  input: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: '#ffffff',
    fontSize: 16,
    marginRight: 10,
  },
  searchBtn: {
    backgroundColor: '#f2a900',
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBtnText: {
    fontSize: 20,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    marginHorizontal: 4,
    alignItems: 'center',
  },
  locationBtn: {
    backgroundColor: '#2a5298',
  },
  refreshBtn: {
    backgroundColor: '#3a6ea5',
  },
  unitBtn: {
    backgroundColor: '#f2a900',
  },
  actionBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  loadingBox: {
    alignItems: 'center',
    marginTop: 30,
  },
  loadingText: {
    color: '#ffffff',
    marginTop: 10,
  },
  errorBox: {
    backgroundColor: 'rgba(255,80,80,0.2)',
    padding: 14,
    borderRadius: 12,
    marginTop: 10,
  },
  errorText: {
    color: '#ffdcdc',
    textAlign: 'center',
  },
  weatherCard: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    marginTop: 10,
  },
  placeName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 6,
  },
  weatherIcon: {
    fontSize: 64,
    marginVertical: 8,
  },
  tempText: {
    fontSize: 56,
    fontWeight: '800',
    color: '#ffffff',
  },
  conditionText: {
    fontSize: 18,
    color: '#dbe4f5',
    marginTop: 4,
    marginBottom: 20,
  },
  detailsRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-around',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
    paddingTop: 16,
  },
  detailBox: {
    alignItems: 'center',
    flex: 1,
  },
  detailDivider: {
    width: 1,
    height: 36,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  detailLabel: {
    color: '#c5d0e6',
    fontSize: 13,
    marginBottom: 4,
  },
  detailValue: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  emptyState: {
    marginTop: 40,
    alignItems: 'center',
  },
  emptyStateText: {
    color: '#c5d0e6',
    textAlign: 'center',
    fontSize: 15,
    lineHeight: 22,
  },
});