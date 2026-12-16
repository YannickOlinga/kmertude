import { optionsDuree } from '../lib/duree'
import './duree-input.css'

// Durée au quart d'heure : boutons − / + (pas de 15 min) et liste pour aller directement à une valeur.
// value / onChange en minutes, sous forme de texte (comme les champs de formulaire existants).
export default function DureeInput({ value, onChange, min = 15, max = 480, label }: {
  value: string; onChange: (v: string) => void; min?: number; max?: number; label: string
}) {
  const n = Number.parseInt(value, 10) || min
  // Une valeur hors grille (ex. 100 min) repart sur le quart d'heure voisin
  const moins = () => onChange(String(Math.max(min, n % 15 ? n - (n % 15) : n - 15)))
  const plus = () => onChange(String(Math.min(max, n % 15 ? n + 15 - (n % 15) : n + 15)))
  return (
    <div className="di">
      <button type="button" onClick={moins} disabled={n <= min} aria-label={`${label} : 15 minutes de moins`}>−</button>
      <select value={String(n)} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {optionsDuree(n, min, max).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <button type="button" onClick={plus} disabled={n >= max} aria-label={`${label} : 15 minutes de plus`}>+</button>
    </div>
  )
}
