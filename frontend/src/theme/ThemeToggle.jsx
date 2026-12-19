import { Moon, Sun } from 'lucide-react'
import { useTheme } from './themeContext'
import { useMarketplaceLocale } from '../features/marketplace/theme/languageContext'

export default function ThemeToggle() {
  const { isDark, toggleTheme } = useTheme()
  const { language } = useMarketplaceLocale()

  const label = language === 'ar'
    ? isDark
      ? 'تفعيل الوضع الفاتح'
      : 'تفعيل الوضع الداكن'
    : isDark
      ? 'Switch to light mode'
      : 'Switch to dark mode'

  return (
    <button
      type="button"
      className="site-theme-toggle"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    >
      {isDark ? <Sun size={20} /> : <Moon size={20} />}
    </button>
  )
}
