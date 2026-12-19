import { useEffect, useMemo, useState } from 'react'
import { Globe } from 'lucide-react'
import { arabic } from './translations'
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
    try { localStorage.setItem(storageKey, language) } catch { /* Storage may be blocked. */ }
  }, [language])
  const value = useMemo(() => ({
    language, setLanguage,
    t: text => language === 'ar' && typeof text === 'string' && Object.hasOwn(arabic, text) ? arabic[text] : text,
  }), [language])
  return <LanguageContext.Provider value={value}>
    <div className="cp-theme" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>{children}</div>
  </LanguageContext.Provider>
}

export function LanguageSwitch() {
  const { language, setLanguage } = useMarketplaceLocale()
  return <div className="cp-language" role="group" aria-label={language === 'ar' ? 'لغة الواجهة' : 'Interface language'}>
    <Globe size={17} aria-hidden="true" />
    <button type="button" lang="ar" aria-pressed={language === 'ar'} onClick={() => setLanguage('ar')}>ع</button>
    <button type="button" lang="en" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
  </div>
}
