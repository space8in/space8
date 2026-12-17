import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { SettingsProvider } from './context/SettingsContext';
import { SessionTimerProvider } from './context/SessionTimerContext';
import { ConfirmProvider } from './context/ConfirmContext';
import TimeEndedModal from './components/common/TimeEndedModal';
import NewBookingAlertBanner from './components/common/NewBookingAlertBanner';
import ThemeRainTransition from './components/common/ThemeRainTransition';
import { Toaster } from 'react-hot-toast';
import './styles/theme.css';

const ThemedToaster = () => {
  const { isDark } = useTheme();
  return (
    <Toaster
      position="top-right"
      gutter={10}
      toastOptions={{
        duration: 4500,
        style: isDark
          ? {
              background: 'linear-gradient(135deg, rgba(64, 5, 24, 0.96) 0%, rgba(40, 2, 14, 0.98) 100%)',
              backdropFilter: 'blur(20px)',
              color: '#FFF7F4',
              border: '1px solid rgba(230, 194, 122, 0.35)',
              borderLeft: '4px solid #E6C27A',
              borderRadius: '14px',
              padding: '0.75rem 1rem',
              fontSize: '0.88rem',
              fontWeight: 500,
              fontFamily: 'var(--font-sans)',
              boxShadow: '0 16px 38px rgba(0, 0, 0, 0.48)'
            }
          : {
              background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.97) 0%, rgba(250, 243, 246, 0.98) 100%)',
              backdropFilter: 'blur(20px)',
              color: '#1F0A12',
              border: '1px solid rgba(125, 10, 40, 0.22)',
              borderLeft: '4px solid #7D0A28',
              borderRadius: '14px',
              padding: '0.75rem 1rem',
              fontSize: '0.88rem',
              fontWeight: 500,
              fontFamily: 'var(--font-sans)',
              boxShadow: '0 14px 34px rgba(74, 4, 22, 0.16)'
            },
        success: {
          style: {
            borderLeft: `4px solid ${isDark ? '#4ADE80' : '#157347'}`
          },
          iconTheme: {
            primary: isDark ? '#4ADE80' : '#157347',
            secondary: isDark ? '#2B020E' : '#FFFFFF'
          }
        },
        error: {
          style: {
            borderLeft: `4px solid ${isDark ? '#F87171' : '#C53030'}`
          },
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
            <ConfirmProvider>
              <SessionTimerProvider>
                <App />
                <TimeEndedModal />
                <NewBookingAlertBanner />
                <ThemeRainTransition />
                <ThemedToaster />
              </SessionTimerProvider>
            </ConfirmProvider>
          </SettingsProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);
