import React, { createContext, useContext, useMemo, useState } from 'react';
import { LANGUAGES, getTranslator } from '../utilities/translations';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    return localStorage.getItem('agriconnect_lang') || 'en';
  });

  const setLanguage = (code) => {
    localStorage.setItem('agriconnect_lang', code);
    setLanguageState(code);
  };

  const t = useMemo(() => getTranslator(language), [language]);
  const currentLangMeta = useMemo(
    () => LANGUAGES.find((l) => l.code === language) || LANGUAGES[0],
    [language]
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, currentLangMeta, languages: LANGUAGES }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
