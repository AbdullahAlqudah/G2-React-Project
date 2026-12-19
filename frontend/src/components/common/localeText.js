import { arabic } from '../../features/marketplace/theme/translations.js'
import { english } from './english.js'

// Only known interface copy is translated. Other content passes through.
export function translateUi(language, text) {
  if (typeof text !== 'string') return text
  const dictionary = language === 'ar' ? arabic : english
  const key = text.trim()
  return Object.hasOwn(dictionary, key) ? text.replace(key, () => dictionary[key]) : text
}
