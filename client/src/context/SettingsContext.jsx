import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const SettingsContext = createContext();

export const SettingsProvider = ({ children }) => {
  const [settings, setSettings] = useState(null);
  const [businessHours, setBusinessHours] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchSettings = async () => {
    try {
      const [settingsRes, hoursRes] = await Promise.all([
        api.get('/site-settings', { params: { _t: Date.now() } }),
        api.get('/business-hours', { params: { _t: Date.now() } })
      ]);

      if (settingsRes.data.success) {
        setSettings(settingsRes.data.data);
      }
      if (hoursRes.data.success) {
        setBusinessHours(hoursRes.data.hours || []);
      }
    } catch (err) {
      console.error('Failed to load site settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  useEffect(() => {
    if (settings) {
      const name = settings.loungeName?.trim() || 'Space8';
      const tagline = settings.tagline?.trim() || 'Luxury American Billiards & Gaming Lounge';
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

