import { Link } from 'react-router-dom'
import './logo.css'

// Logo officiel Kmertude (celui de la page d'accueil) : « Kmertude » + anneau vert + « soutien scolaire ».
// tone : 'light' = texte blanc (fond sombre / vidéo), 'dark' = texte encre (fond clair).
export default function Logo({ tone = 'dark', size = 'md', subtitle = true, shadow = false, className = '', onClick }: {
  tone?: 'light' | 'dark'
  size?: 'sm' | 'md' | 'lg'
  subtitle?: boolean
  shadow?: boolean
  className?: string
  onClick?: () => void
}) {
  return (
    <Link to="/" className={`kl kl-${tone} kl-${size} ${shadow ? 'kl-shadow' : ''} ${className}`.trim()} aria-label="Kmertude — accueil" onClick={onClick}>
      <span className="kl-title">Kmertude</span>
      {subtitle && (
        <span className="kl-sub">
          <i className="kl-icon" aria-hidden="true" />
          <span>soutien scolaire</span>
        </span>
      )}
    </Link>
  )
}
