import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import hi from './locales/hi.json';

export const LANG_STORAGE_KEY = 'winterwaste_lang';

function detectInitialLanguage(): 'en' | 'hi' {
  if (typeof window === 'undefined') return 'en';
  const saved = window.localStorage?.getItem(LANG_STORAGE_KEY);
  if (saved === 'en' || saved === 'hi') return saved;
  const browser = (window.navigator?.language || '').toLowerCase();
  if (browser.startsWith('hi')) return 'hi';
  return 'en';
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
  },
  lng: detectInitialLanguage(),
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export function setAppLanguage(lang: 'en' | 'hi') {
  if (typeof window !== 'undefined') {
    window.localStorage?.setItem(LANG_STORAGE_KEY, lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }
  void i18n.changeLanguage(lang);
}

if (typeof document !== 'undefined') {
  document.documentElement.lang = i18n.language;
}

export default i18n;
