import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';
import { prefetchCatalog } from '../services/gameService';

const SettingsContext = createContext();
const SETTINGS_CACHE_KEY = 'space8_settings_cache_v1';

const readCachedSettings = () => {
  try {
    const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const SettingsProvider = ({ children }) => {
  const initialCache = readCachedSettings();
  const [settings, setSettings] = useState(initialCache?.settings || null);
  const [businessHours, setBusinessHours] = useState(initialCache?.businessHours || []);
  const [loading, setLoading] = useState(!initialCache?.settings);

  const fetchSettings = async () => {
    try {
      const [settingsRes, hoursRes] = await Promise.all([
        api.get('/site-settings'),
        api.get('/business-hours')
      ]);

      const nextSettings = settingsRes.data.success ? settingsRes.data.data : null;
      const nextHours = hoursRes.data.success ? (hoursRes.data.hours || []) : [];

      if (nextSettings) {
        setSettings(nextSettings);
      }
      if (hoursRes.data.success) {
        setBusinessHours(nextHours);
      }

      try {
        localStorage.setItem(
          SETTINGS_CACHE_KEY,
          JSON.stringify({ settings: nextSettings || settings, businessHours: nextHours })
        );
      } catch {
        // Ignore quota errors
      }
    } catch (err) {
      console.error('Failed to load site settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
    prefetchCatalog();
  }, []);

  useEffect(() => {
    if (settings) {
      const name = settings.loungeName?.trim() || 'Space8';
      const tagline = settings.tagline?.trim() || 'Luxury American Pool, Snooker & Gaming Lounge';
      document.title = `${name} — ${tagline}`;
    }
  }, [settings]);

  return (
    <SettingsContext.Provider
      value={{
        settings,
        loungeName: settings?.loungeName?.trim() || 'Space8',
        businessHours,
        loading,
        currencySymbol: settings?.currencySymbol || '₹',
        currency: settings?.currency || 'INR',
        refreshSettings: fetchSettings
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);

