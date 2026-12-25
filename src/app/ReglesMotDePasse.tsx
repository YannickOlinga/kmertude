import { Icon } from './icons'
import { normaliserMotDePasse, REGLES_MDP } from '../lib/motDePasse'
import './regles-mdp.css'

// Conditions du mot de passe, cochées au fur et à mesure de la saisie
export default function ReglesMotDePasse({ value }: { value: string }) {
  const pw = normaliserMotDePasse(value)
  return (
    <ul className="rm" aria-label="Conditions du mot de passe">
      {REGLES_MDP.map((r) => {
        const ok = r.ok(pw)
        return (
          <li key={r.cle} className={ok ? 'ok' : ''}>
            <i aria-hidden="true">{ok && <Icon name="check" size={10} />}</i>
            <span>{r.label}</span>{ok && <span className="rm-sr">(rempli)</span>}
          </li>
        )
      })}
    </ul>
  )
}
