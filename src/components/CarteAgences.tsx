import { Link } from 'react-router-dom'
import { VILLES } from '../lib/geocode'
import { CONTOUR, px, py } from '../lib/carteCameroun'
import { AGENCES, GRANDES_VILLES, lienAgence } from '../lib/agences'
import './ContactCarteSection.css'

// Carte du Cameroun cliquable : chaque point ouvre la page de la ville.
// `active` met une ville en avant (page d'une agence).
export default function CarteAgences({ active }: { active?: string }) {
  return (
    <svg className="km-carte" viewBox="-45 0 415 480" role="group" aria-label="Carte du Cameroun : choisissez votre ville">
      <path className="km-carte-ombre" d={CONTOUR} transform="translate(7 7)" />
      <path className="km-carte-pays" d={CONTOUR} />
      {AGENCES.map(({ slug, nom }) => {
        const c = VILLES[slug]
        if (!c) return null
        const x = px(c.lng), y = py(c.lat)
        const grande = active ? slug === active : GRANDES_VILLES.includes(slug)
        return (
          <Link key={slug} to={lienAgence(slug)} className={`km-carte-ville${grande ? ' grande' : ''}${slug === active ? ' active' : ''}`} aria-label={nom}>
            <circle className="zone" cx={x} cy={y} r={slug === active ? 26 : 11} />
            <circle className="point" cx={x} cy={y} r={slug === active ? 14 : grande ? 9 : 5.5} />
            {slug === 'douala' ? <text x={x - 8} y={y + 32} textAnchor="end">{nom}</text>
              : slug === 'bafoussam' ? <text x={x + 15} y={y + 6} textAnchor="start">{nom}</text>
              : <text x={x} y={y - 15} textAnchor="middle">{nom}</text>}
          </Link>
        )
      })}
    </svg>
  )
}
