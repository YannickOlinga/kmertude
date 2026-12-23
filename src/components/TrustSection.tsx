import { useRef } from 'react'
import { asset } from '../lib/asset'
import { useCarrousel } from './useCarrousel'
import './carrousel.css'
import './TrustSection.css'

// « Ils nous font confiance » : familles, élèves et enseignants de la communauté.
// Profils d'illustration : remplacer par de vrais membres (avec leur accord) avant le lancement.
// `photo` : portrait carré (320 px) de public/img/confiance/. Photos gratuites Freepik (attribution
// dans la page) et une photo du site (Nadège).
type Membre = { nom: string; role: string; ville: string; photo: string }

const MEMBRES: Membre[] = [
  { nom: 'Ngo Bassong Estelle', role: 'Maman de deux élèves', ville: 'Douala', photo: 'confiance/estelle.webp' },
  { nom: 'Mbarga Junior', role: 'Élève de 3e', ville: 'Yaoundé', photo: 'confiance/junior.webp' },
  { nom: 'Fotso Kamdem Arnaud', role: 'Enseignant de mathématiques', ville: 'Bafoussam', photo: 'confiance/arnaud.webp' },
  { nom: 'Aïcha Bello', role: 'Élève de CM2', ville: 'Garoua', photo: 'confiance/aicha.webp' },
  { nom: 'Ebanda Nadège', role: 'Étudiante en licence', ville: 'Buea', photo: 'confiance/nadege.webp' },
  { nom: 'Tchoumi Raïssa', role: 'Enseignante d’anglais', ville: 'Douala', photo: 'confiance/raissa.webp' },
]

// Sur mobile, la liste devient un carrousel (voir useCarrousel)
export default function TrustSection() {
  const defile = useRef<HTMLUListElement>(null)
  const c = useCarrousel(defile, MEMBRES.length)
  return (
    <section className="trust" aria-labelledby="trust-title">
      <div className="trust-head">
        <h2 id="trust-title" className="km-ecrit">Ils nous font confiance</h2>
        <p>Familles, élèves et enseignants avancent avec Skillway partout au Cameroun.</p>
      </div>
      <ul className="trust-list" ref={defile} {...c.liste}>
        {MEMBRES.map((m) => (
          <li key={m.nom} className="trust-card">
            <img src={asset(`/img/${m.photo}`)} alt="" width={88} height={88} loading="lazy" decoding="async" />
            <strong>{m.nom}</strong>
            <span>{m.role}</span>
            <small>{m.ville}</small>
          </li>
        ))}
      </ul>
      <div className="km-dots" role="group" aria-label="Choisir un membre">
        {MEMBRES.map((m, i) => (
          <button key={m.nom} type="button" className={i === c.actif ? 'on' : ''} aria-label={`${m.nom} (${i + 1} sur ${MEMBRES.length})`}
            aria-current={i === c.actif ? 'true' : undefined} onClick={() => c.choisir(i)} />
        ))}
      </div>
      <p className="trust-credit">Photos : Freepik</p>
    </section>
  )
}
