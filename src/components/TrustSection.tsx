import { img } from '../lib/asset'
import './TrustSection.css'

// « Ils nous font confiance » : familles, élèves et enseignants de la communauté.
// Profils d'illustration : remplacer par de vrais membres (avec leur accord) avant le lancement.
// `photo` : nom d'une image de public/img ; `cadrage` : object-position pour centrer le visage.
type Membre = { nom: string; role: string; ville: string; photo: string; cadrage: string }

const MEMBRES: Membre[] = [
  { nom: 'Ngo Bassong Estelle', role: 'Maman de deux élèves', ville: 'Douala', photo: '/etudiante-campus.jpg', cadrage: '50% 22%' },
  { nom: 'Mbarga Junior', role: 'Élève de 3e', ville: 'Yaoundé', photo: '/c.jpg', cadrage: '50% 18%' },
  { nom: 'Fotso Kamdem Arnaud', role: 'Enseignant de mathématiques', ville: 'Bafoussam', photo: '/w.jpg', cadrage: '48% 20%' },
  { nom: 'Aïcha Bello', role: 'Élève de CM2', ville: 'Garoua', photo: '/d.jpg', cadrage: '52% 18%' },
  { nom: 'Ebanda Nadège', role: 'Étudiante en licence', ville: 'Buea', photo: '/etudiante.jpg', cadrage: '52% 22%' },
  { nom: 'Tchoumi Raïssa', role: 'Enseignante d’anglais', ville: 'Douala', photo: '/k.jpg', cadrage: '68% 25%' },
]

export default function TrustSection() {
  return (
    <section className="trust" aria-labelledby="trust-title">
      <div className="trust-head">
        <h2 id="trust-title">Ils nous font confiance</h2>
        <p>Familles, élèves et enseignants avancent avec Kmertude partout au Cameroun.</p>
      </div>
      <ul className="trust-list">
        {MEMBRES.map((m) => (
          <li key={m.nom} className="trust-card">
            <img {...img(m.photo, '96px')} alt="" loading="lazy" decoding="async" style={{ objectPosition: m.cadrage }} />
            <strong>{m.nom}</strong>
            <span>{m.role}</span>
            <small>{m.ville}</small>
          </li>
        ))}
      </ul>
    </section>
  )
}
