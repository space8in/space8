import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { SettingsProvider } from './context/SettingsContext';
import { SessionTimerProvider } from './context/SessionTimerContext';
import TimeEndedModal from './components/common/TimeEndedModal';
import ThemeRainTransition from './components/common/ThemeRainTransition';
import { Toaster } from 'react-hot-toast';
import './styles/theme.css';

const ThemedToaster = () => {
  const { isDark } = useTheme();
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        style: isDark
          ? {
              background: 'rgba(58, 5, 22, 0.96)',
              backdropFilter: 'blur(16px)',
              color: '#FFF7F4',
              border: '1px solid rgba(255, 220, 230, 0.2)',
              borderRadius: '12px',
              fontSize: '0.9rem',
              fontFamily: 'var(--font-sans)',
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)'
            }
          : {
              background: 'rgba(255, 255, 255, 0.95)',
              backdropFilter: 'blur(16px)',
              color: '#1F0A12',
              border: '1px solid rgba(125, 10, 40, 0.2)',
              borderRadius: '12px',
              fontSize: '0.9rem',
              fontFamily: 'var(--font-sans)',
              boxShadow: '0 10px 30px rgba(74, 4, 22, 0.14)'
            },
        success: {
          iconTheme: {
            primary: isDark ? '#4ADE80' : '#157347',
            secondary: isDark ? '#2B020E' : '#FFFFFF'
          }
        },
        error: {
          iconTheme: {
            primary: isDark ? '#F87171' : '#C53030',
            secondary: isDark ? '#2B020E' : '#FFFFFF'
          }
        }
      }}
    />
  );
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <SettingsProvider>
            <SessionTimerProvider>
              <App />
              <TimeEndedModal />
              <ThemeRainTransition />
              <ThemedToaster />
            </SessionTimerProvider>
          </SettingsProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);
