import { useState } from 'react'
import './etoiles.css'

const LIBELLES = ['', 'Décevant', 'Peut mieux faire', 'Bien', 'Très bien', 'Excellent']

const Etoile = ({ pct, size }: { pct: number; size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="et-svg">
    <defs><clipPath id={`et-${pct}`}><rect x="0" y="0" width={24 * pct} height="24" /></clipPath></defs>
    <path className="et-vide" d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
    <path className="et-plein" clipPath={`url(#et-${pct})`} d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
  </svg>
)

// Affichage d'une note sur 5 (demi-étoiles comprises)
export function EtoilesNote({ note, size = 16, avecValeur = false }: { note: number; size?: number; avecValeur?: boolean }) {
  return (
    <span className="et" role="img" aria-label={`Note : ${note.toFixed(1).replace('.', ',')} sur 5`}>
      {[1, 2, 3, 4, 5].map((i) => <Etoile key={i} size={size} pct={Math.max(0, Math.min(1, Math.round((note - i + 1) * 2) / 2))} />)}
      {avecValeur && <b className="et-val">{note.toFixed(1).replace('.', ',')}</b>}
    </span>
  )
}

// Saisie : 1 à 5 étoiles, au clic ou au clavier (flèches)
export function EtoilesSaisie({ value, onChange, size = 34 }: { value: number; onChange: (n: number) => void; size?: number }) {
  const [survol, setSurvol] = useState(0)
  const affiche = survol || value
  return (
    <div className="et-saisie">
      <div className="et-boutons" role="radiogroup" aria-label="Votre note" onMouseLeave={() => setSurvol(0)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i} étoile${i > 1 ? 's' : ''} : ${LIBELLES[i]}`}
            tabIndex={value === i || (value === 0 && i === 1) ? 0 : -1}
            className={i <= affiche ? 'on' : ''} onMouseEnter={() => setSurvol(i)} onClick={() => onChange(i)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); onChange(Math.min(5, (value || 0) + 1)) }
              if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); onChange(Math.max(1, (value || 2) - 1)) }
            }}>
            <Etoile size={size} pct={i <= affiche ? 1 : 0} />
          </button>
        ))}
      </div>
      <span className="et-libelle" aria-live="polite">{affiche ? LIBELLES[affiche] : 'Touchez une étoile'}</span>
    </div>
  )
}
