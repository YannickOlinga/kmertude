import { Icon } from './icons'
import { useTheme } from '../lib/theme'
import './theme-toggle.css'

// Interrupteur clair / sombre : piste avec soleil et lune, pastille qui glisse sous le mode actif
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useTheme()
  const dark = theme === 'dark'
  return (
    <button type="button" role="switch" aria-checked={dark} className={`theme-toggle${dark ? ' is-dark' : ''} ${className}`}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-label="Mode sombre" title={dark ? 'Passer en mode clair' : 'Passer en mode sombre'}>
      <span className="tt-knob" aria-hidden="true" />
      <span className="tt-ico tt-sun" aria-hidden="true"><Icon name="sun" size={14} /></span>
      <span className="tt-ico tt-moon" aria-hidden="true"><Icon name="moon" size={13} /></span>
    </button>
  )
}
