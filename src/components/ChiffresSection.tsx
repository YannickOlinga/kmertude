import './ChiffresSection.css'

// Bandeau de transition sous le hero. Uniquement des engagements déjà affichés sur le site
// (page demande, critères de sélection) : pas de statistique tant qu'elle n'est pas mesurée.
const CHIFFRES: { valeur: string; unite: string; texte: string }[] = [
  { valeur: '72', unite: 'h', texte: 'pour vous présenter un enseignant, en moyenne' },
  { valeur: 'Bac+3', unite: '', texte: 'minimum pour tous nos enseignants' },
  { valeur: '5', unite: 'niveaux', texte: 'du primaire aux adultes' },
  { valeur: '0', unite: 'FCFA', texte: 'le bilan personnalisé et le rappel d’un conseiller' },
]

export default function ChiffresSection() {
  return (
    <section className="km-chiffres" aria-labelledby="km-chiffres-titre">
      <h2 id="km-chiffres-titre" className="km-ecrit">Skillway en quelques chiffres</h2>
      <ul>
        {CHIFFRES.map((c) => (
          <li key={c.texte}>
            <strong>{c.valeur}{c.unite && <> <small>{c.unite}</small></>}</strong>
            <p>{c.texte}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
