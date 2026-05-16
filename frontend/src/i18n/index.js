import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '../../public/locales/en/translation.json';
import fr from '../../public/locales/fr/translation.json';
import ar from '../../public/locales/ar/translation.json';

const isBrowser = typeof window !== 'undefined';

function detectLanguage() {
  if (!isBrowser) return 'en';

  const stored = window.localStorage.getItem('i18nextLng');
  if (stored === 'en' || stored === 'fr' || stored === 'ar') return stored;

  const browserLang = window.navigator.language?.slice(0, 2);
  if (browserLang === 'fr') return 'fr';
  if (browserLang === 'ar') return 'ar';

  return 'en';
}

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      fr: { translation: fr },
      ar: { translation: ar },
    },
    lng: detectLanguage(),
    fallbackLng: 'en',
    supportedLngs: ['en', 'fr', 'ar'],
    debug: process.env.NODE_ENV === 'development',
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });

if (isBrowser) {
  window.document.documentElement.lang = i18n.language || 'en';
  window.document.documentElement.dir = i18n.dir(i18n.language || 'en');
  i18n.on('languageChanged', (lng) => {
    window.localStorage.setItem('i18nextLng', lng);
    window.document.documentElement.lang = lng;
    window.document.documentElement.dir = i18n.dir(lng);
  });
}

export default i18n;
