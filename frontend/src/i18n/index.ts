import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en.json'
import lt from './lt.json'

export type Language = 'lt' | 'en'

const storageKey = 'viko-library.language'

// Lithuanian unless this browser chose English before. Both languages are bundled: they are small, and switching
// needs no loading state.
void i18n.use(initReactI18next).init({
  resources: { lt: { translation: lt }, en: { translation: en } },
  lng: localStorage.getItem(storageKey) === 'en' ? 'en' : 'lt',
  fallbackLng: 'lt',
  // React already escapes what it renders.
  interpolation: { escapeValue: false },
})

document.documentElement.lang = i18n.language
i18n.on('languageChanged', (language) => {
  localStorage.setItem(storageKey, language)
  document.documentElement.lang = language
})

export function currentLanguage(): Language {
  return i18n.language === 'en' ? 'en' : 'lt'
}

// For Intl formatters: dates and numbers follow the chosen language.
export function localeTag() {
  return currentLanguage() === 'en' ? 'en-GB' : 'lt-LT'
}

export default i18n
