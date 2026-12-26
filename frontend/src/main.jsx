import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import '@fontsource-variable/overpass/wght.css';
import './styles/global.css';

// After a new release, a tab opened earlier asks for page files that no longer exist.
// Reload once to get the new version, but never in a loop.
const RELOADED_AT = 'smart-traffic-reloaded-at';
window.addEventListener('vite:preloadError', (event) => {
  if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT)) < 30000) return;
  sessionStorage.setItem(RELOADED_AT, Date.now());
  event.preventDefault();
  window.location.reload();
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);
