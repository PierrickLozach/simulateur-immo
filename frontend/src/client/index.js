import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { SnackbarProvider } from 'notistack';
import App from '../App';
import { AuthProvider } from '../contexts/AuthContext';
import { ThemeProvider } from '../contexts/ThemeContext';
import { ExperienceProvider } from '../contexts/ExperienceContext';
import '../i18n';
import './styles.css';

// Service worker strategy:
// - Production: register for offline caching/PWA behavior.
// - Development: aggressively remove existing workers/caches to prevent stale assets.
if ('serviceWorker' in navigator) {
  if (process.env.NODE_ENV === 'production') {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then((registration) => {
          console.log('SW registered:', registration.scope);
        })
        .catch((error) => {
          console.log('SW registration failed:', error);
        });
    });
  } else {
    // Development should never run a stale service worker from a prior production build.
    window.addEventListener('load', async () => {
      try {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((registration) => registration.unregister()));

        if ('caches' in window) {
          const cacheKeys = await caches.keys();
          await Promise.all(cacheKeys.map((key) => caches.delete(key)));
        }
      } catch (error) {
        console.log('SW cleanup failed in development:', error);
      }
    });
  }
}

const container = document.getElementById('root');
// Provider order matters:
// 1) Helmet/Router provide app-wide document + navigation context
// 2) Theme/Experience/Auth add global UI and user state
// 3) Snackbar handles toast notifications for all pages
const appTree = (
  <HelmetProvider>
    <BrowserRouter>
      <ThemeProvider>
        <ExperienceProvider>
          <AuthProvider>
            <SnackbarProvider
              maxSnack={3}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              autoHideDuration={4000}
            >
              <App />
            </SnackbarProvider>
          </AuthProvider>
        </ExperienceProvider>
      </ThemeProvider>
    </BrowserRouter>
  </HelmetProvider>
);

// If server-rendered markup exists, hydrate it to preserve SSR output and attach events.
// Otherwise do a normal client-side render.
if (container && container.hasChildNodes()) {
  hydrateRoot(container, appTree);
} else if (container) {
  const root = createRoot(container);
  root.render(appTree);
}
