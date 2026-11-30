import { Icon } from './icons'
import { useTheme } from '../lib/theme'

// Bouton clair / sombre
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useTheme()
  const dark = theme === 'dark'
  return (
    <button type="button" className={`theme-toggle ${className}`} onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-label={dark ? 'Passer en mode clair' : 'Passer en mode sombre'} title={dark ? 'Mode clair' : 'Mode sombre'} aria-pressed={dark}>
      <Icon name={dark ? 'sun' : 'moon'} size={16} />
    </button>
  )
}
