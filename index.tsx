import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/500.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/cairo/900.css';
import App from './App';
import { AppErrorBoundary } from './components/layout/AppErrorBoundary';
import { reloadOnceForStaleChunk } from './lib/lazyWithRetry';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { AppProvider } from './contexts/AppContext';
import { SettingsProvider } from './contexts/SettingsContext';
import { StoreConfigProvider } from './contexts/StoreConfigContext';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

window.addEventListener('vite:preloadError', event => {
  if (reloadOnceForStaleChunk()) event.preventDefault();
});

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ThemeProvider>
      <LanguageProvider>
        <AppProvider>
          <SettingsProvider>
            <StoreConfigProvider>
              <AppErrorBoundary><App /></AppErrorBoundary>
            </StoreConfigProvider>
          </SettingsProvider>
        </AppProvider>
      </LanguageProvider>
    </ThemeProvider>
  </React.StrictMode>
);