import { flushSync } from 'react-dom'
import { Icon } from './icons'
import { setThemeAnime, useTheme } from '../lib/theme'
import './theme-toggle.css'

// Interrupteur clair / sombre : piste avec soleil et lune, pastille qui glisse sous le mode actif.
// Le nouveau thème se dévoile en cercle depuis l'interrupteur.
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme] = useTheme()
  const dark = theme === 'dark'
  return (
    <button type="button" role="switch" aria-checked={dark} className={`theme-toggle${dark ? ' is-dark' : ''} ${className}`}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        setThemeAnime(dark ? 'light' : 'dark', r.left + r.width / 2, r.top + r.height / 2, (maj) => flushSync(maj))
      }}
      aria-label="Mode sombre" title={dark ? 'Passer en mode clair' : 'Passer en mode sombre'}>
      <span className="tt-knob" aria-hidden="true" />
      <span className="tt-ico tt-sun" aria-hidden="true"><Icon name="sun" size={14} /></span>
      <span className="tt-ico tt-moon" aria-hidden="true"><Icon name="moon" size={13} /></span>
    </button>
  )
}
