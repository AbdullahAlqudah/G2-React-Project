import { useEffect, useMemo, useState } from 'react'
import { translateUi } from '../../../components/common/localeText'
import { LanguageContext, useMarketplaceLocale } from './languageContext'

const storageKey = 'careerpath.marketplace.language'

function initialLanguage() {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved === 'ar' || saved === 'en') return saved
  } catch { /* Storage may be blocked. */ }
  return 'ar'
}

export function MarketplaceLanguageProvider({ children }) {
  const [language, setLanguage] = useState(initialLanguage)
  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
    try { localStorage.setItem(storageKey, language) } catch { /* Storage may be blocked. */ }
  }, [language])
  const value = useMemo(() => ({
    language, setLanguage,
    t: text => translateUi(language, text),
  }), [language])
  return <LanguageContext.Provider value={value}>
    <div className="cp-theme" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>{children}</div>
  </LanguageContext.Provider>
}

export function LanguageSwitch() {
  const { language, setLanguage } = useMarketplaceLocale()
  const english = language === 'en'
  return <button type="button" className="cp-language" role="switch" dir="ltr"
    aria-label={english ? 'English language' : 'اللغة الإنجليزية'}
    aria-checked={english}
    onClick={() => setLanguage(english ? 'ar' : 'en')}>
    <span lang="ar" aria-hidden="true">ع</span>
    <span lang="en" aria-hidden="true">EN</span>
  </button>
}
