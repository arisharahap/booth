import React from "react";
import { DEFAULT_LANG, SUPPORTED_LANGS, t as translate } from "@/i18n/i18n";

const LanguageContext = React.createContext({
  lang: DEFAULT_LANG,
  setLang: () => {},
  t: (key) => key,
  supported: SUPPORTED_LANGS,
});

function getInitialLang() {
  try {
    const stored = window.localStorage.getItem("app_lang");
    if (stored) return stored;
  } catch {
    // ignore
  }
  return DEFAULT_LANG;
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = React.useState(getInitialLang);

  const setLang = React.useCallback((next) => {
    setLangState(next);
    try {
      window.localStorage.setItem("app_lang", next);
    } catch {
      // ignore
    }
  }, []);

  const value = React.useMemo(
    () => ({
      lang,
      setLang,
      t: (key) => translate(lang, key),
      supported: SUPPORTED_LANGS,
    }),
    [lang, setLang]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage() {
  return React.useContext(LanguageContext);
}
