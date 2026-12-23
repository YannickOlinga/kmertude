import type { ReactNode } from 'react'
import './ChiffresSection.css'

// Bandeau de transition sous le hero. Uniquement des engagements déjà affichés sur le site
// (page demande, critères de sélection) : pas de statistique tant qu'elle n'est pas mesurée.
const ic = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
)

const CHIFFRES: { valeur: string; unite: string; texte: string; icone: ReactNode; ton: string }[] = [
  {
    valeur: '72', unite: 'h', texte: 'pour vous présenter un enseignant, en moyenne', ton: 'vert',
    icone: ic(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  },
  {
    valeur: 'Bac+3', unite: '', texte: 'minimum pour tous nos enseignants', ton: 'soleil',
    icone: ic(<><path d="M2 9l10-5 10 5-10 5z" /><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5" /><path d="M22 9v6" /></>),
  },
  {
    valeur: '5', unite: 'niveaux', texte: 'du primaire aux adultes', ton: 'rose',
    icone: ic(<><path d="M3 20h18" /><path d="M5 20v-4h4v4" /><path d="M10 20v-8h4v8" /><path d="M15 20V8h4v12" /></>),
  },
  {
    valeur: '0', unite: 'FCFA', texte: 'le bilan personnalisé et le rappel d’un conseiller', ton: 'vert',
    icone: ic(<><rect x="3" y="8" width="18" height="13" rx="2" /><path d="M12 8v13M3 12h18" /><path d="M12 8c-2-4-6-4-6-1.5S9 8 12 8c3 0 6-1 6-1.5S14 4 12 8z" /></>),
  },
]

export default function ChiffresSection() {
  return (
    <section className="km-chiffres" aria-labelledby="km-chiffres-titre">
      <div className="km-chiffres-tete">
        <p className="km-chiffres-sur">Nos engagements</p>
        <h2 id="km-chiffres-titre" className="km-ecrit">Skillway en quelques chiffres</h2>
      </div>
      <ul>
        {CHIFFRES.map((c) => (
          <li key={c.texte} className={`km-chiffre km-chiffre--${c.ton}`}>
            <span className="km-chiffre-icone">{c.icone}</span>
            <strong>{c.valeur}{c.unite && <> <small>{c.unite}</small></>}</strong>
            <p>{c.texte}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
