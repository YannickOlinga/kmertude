import { useRef } from 'react'
import { useCarrousel } from './useCarrousel'
import './TestimonialSection.css'
import './carrousel.css'

// Avis de familles (exemples d'illustration : à remplacer par de vrais avis avant le lancement).
// Sur mobile, les avis deviennent un carrousel (voir useCarrousel).
const AVIS = [
  { nom: 'Christelle Mbiya', date: 'il y a 2 jours', titre: 'Super prof et super méthode', texte: 'Ma fille est en Terminale et avait beaucoup de mal avec la philosophie. Nous avons trouvé un prof super compétent qui a su la mettre en confiance et lui donner une méthode. Les résultats sont là. Merci Skillway !' },
  { nom: 'Serge Tchakounté', date: 'il y a 1 semaine', titre: 'Excellente prise en charge', texte: 'Mon fils en 3ème avait beaucoup de difficultés en mathématiques. Le prof que Skillway nous a trouvé est patient et pédagogue. Les progrès sont visibles après seulement quelques semaines. Je recommande vivement !' },
  { nom: 'Aïssatou Hamadou', date: 'il y a 2 semaines', titre: 'Stage de vacances réussi', texte: 'Ma fille a suivi un stage de préparation au BEPC pendant les vacances. Le format intensif lui a beaucoup plu et elle se sent beaucoup plus confiante pour l’examen. Merci à l’équipe Skillway !' },
]

export default function TestimonialSection() {
  const defile = useRef<HTMLDivElement>(null)
  const c = useCarrousel(defile, AVIS.length, 6000)
  return (
    <section className="testimonial-section">
      <div className="testimonial-header">
        <h2 className="km-ecrit">Ce qu’ils en disent</h2>
      </div>

      <div className="testimonials-container" ref={defile} {...c.liste}>
        {AVIS.map((a) => (
          <div key={a.nom} className="testimonial-card">
            <div className="testimonial-header-info">
              <div className="reviewer-info">
                <span className="reviewer-name">{a.nom}</span>
                <span className="review-date">{a.date}</span>
              </div>
            </div>
            {/* Guillemets roses : on voit d'un coup d'œil que quelqu'un parle */}
            <svg className="testimonial-quote" viewBox="0 0 34 24" width="34" height="24" aria-hidden="true">
              <path d="M7.5 0A7.5 7.5 0 0 0 7 15c-.3 3-2 5.3-4.6 6.7L4 24c6.5-2.7 11-8.3 11-16A7.5 7.5 0 0 0 7.5 0zM26.5 0A7.5 7.5 0 0 0 26 15c-.3 3-2 5.3-4.6 6.7L23 24c6.5-2.7 11-8.3 11-16A7.5 7.5 0 0 0 26.5 0z" fill="currentColor" />
            </svg>
            <h3 className="testimonial-title">{a.titre}</h3>
            <p className="testimonial-text">{a.texte}</p>
          </div>
        ))}
      </div>
      <div className="km-dots" role="group" aria-label="Choisir un avis">
        {AVIS.map((a, i) => (
          <button key={a.nom} type="button" className={i === c.actif ? 'on' : ''} aria-label={`Avis de ${a.nom} (${i + 1} sur ${AVIS.length})`}
            aria-current={i === c.actif ? 'true' : undefined} onClick={() => c.choisir(i)} />
        ))}
      </div>
    </section>
  )
}
