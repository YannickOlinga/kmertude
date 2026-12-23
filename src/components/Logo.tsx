import { Link } from 'react-router-dom'
import './logo.css'

// Logo officiel Skillway (kit dans public/brand).
// tone : 'dark' = version claire (texte vert foncé, pour fond clair) ;
//        'light' = version sombre (texte blanc, pour fond vert forêt : pied de page) ;
//        'white' = version blanche unie (sur photo, sous un voile vert forêt — charte p. 13).
// Pas d'ombre ni de cadre autour du logo (charte p. 14).
// En mode sombre des espaces, la version claire bascule automatiquement sur la version sombre (logo.css).
// compact : pictogramme seul (petits espaces), sinon logo horizontal complet.
const B = import.meta.env.BASE_URL + 'brand/'
const HORIZ_CLAIR = B + 'Skillway_horizontal_clair.svg'
const HORIZ_SOMBRE = B + 'Skillway_horizontal_sombre.svg'
const ICONE_CLAIR = B + 'Skillway_icone_clair_sans_marge.svg'
const ICONE_SOMBRE = B + 'Skillway_icone_sombre_sans_marge.svg'
const HORIZ_BLANC = B + 'Skillway_horizontal_blanc.svg'
const ICONE_BLANC = B + 'Skillway_icone_blanc_sans_marge.svg'

export default function Logo({ tone = 'dark', size = 'md', className = '', onClick }: {
  tone?: 'light' | 'dark' | 'white'
  size?: 'sm' | 'md' | 'lg'
  /** Conservé pour compatibilité : le logo Skillway n'a pas de sous-titre. */
  subtitle?: boolean
  className?: string
  onClick?: () => void
}) {
  const sombre = tone !== 'dark'
  const full = tone === 'white' ? HORIZ_BLANC : sombre ? HORIZ_SOMBRE : HORIZ_CLAIR
  const mark = tone === 'white' ? ICONE_BLANC : sombre ? ICONE_SOMBRE : ICONE_CLAIR
  return (
    <Link to="/" className={`kl kl-${tone} kl-${size} ${className}`.trim()} aria-label="Skillway — accueil" onClick={onClick}>
      <img className="kl-full kl-main" src={full} alt="" width={1280} height={342} decoding="async" />
      {!sombre && <img className="kl-full kl-alt" src={HORIZ_SOMBRE} alt="" width={1280} height={342} decoding="async" />}
      <img className="kl-mark kl-main" src={mark} alt="" width={1200} height={1077} decoding="async" />
      {!sombre && <img className="kl-mark kl-alt" src={ICONE_SOMBRE} alt="" width={1200} height={1077} decoding="async" />}
    </Link>
  )
}
