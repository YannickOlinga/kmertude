import { useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { VILLES } from '../lib/geocode'
import { CONTOUR, px, py } from '../lib/carteCameroun'
import './ContactCarteSection.css'

// Bandeau « Nous contacter » : téléphone, rappel, message, et carte du Cameroun cliquable.
// Choisir une ville (carte ou liste) ouvre la demande avec le lieu déjà rempli.
// L'ancre #villes est la cible de « Choisir ma ville » dans la barre du site.
const NOMS: [cle: string, nom: string][] = [
  ['bafoussam', 'Bafoussam'], ['bamenda', 'Bamenda'], ['bertoua', 'Bertoua'], ['buea', 'Buea'], ['douala', 'Douala'],
  ['dschang', 'Dschang'], ['ebolowa', 'Ebolowa'], ['edea', 'Edéa'], ['garoua', 'Garoua'], ['kribi', 'Kribi'],
  ['kumba', 'Kumba'], ['limbe', 'Limbé'], ['maroua', 'Maroua'], ['ngaoundere', 'Ngaoundéré'], ['yaounde', 'Yaoundé'],
]
const GRANDES = ['yaounde', 'douala', 'bafoussam']
const lien = (nom: string) => `/demande?city=${encodeURIComponent(nom)}`

export default function ContactCarteSection() {
  const navigate = useNavigate()
  const { hash, key } = useLocation()
  const section = useRef<HTMLElement>(null)

  useEffect(() => {
    if (hash !== '#villes') return
    // Les images et sections chargées en cours de défilement décalent la page :
    // on recale la position pendant 3 s, sauf si le visiteur reprend la main.
    const viser = (behavior: ScrollBehavior) => section.current?.scrollIntoView({ block: 'center', behavior })
    const depart = window.setTimeout(() => viser('instant'), 150)
    const suivi = new ResizeObserver(() => viser('instant'))
    suivi.observe(document.body)
    const arreter = () => suivi.disconnect()
    const fin = window.setTimeout(arreter, 3000)
    const gestes = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const
    gestes.forEach((g) => window.addEventListener(g, arreter, { once: true, passive: true }))
    return () => {
      window.clearTimeout(depart)
      window.clearTimeout(fin)
      arreter()
      gestes.forEach((g) => window.removeEventListener(g, arreter))
    }
  }, [hash, key])

  // L'assistant prend le message ; s'il est désactivé, on passe par la demande
  const ecrire = () => {
    const libre = window.dispatchEvent(new CustomEvent('km:assistant', { cancelable: true }))
    if (libre) navigate('/demande')
  }

  return (
    <section ref={section} id="villes" className="km-contact" aria-labelledby="km-contact-title">
      <div className="km-contact-inner">
        <div className="km-contact-actions">
          <h2 id="km-contact-title" className="km-ecrit km-ecrit-g">Parlons-en ensemble</h2>
          <a className="km-contact-btn tel" href="tel:+237622244994">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            +237 622 244 994
          </a>
          <Link className="km-contact-btn" to="/demande">Me faire rappeler</Link>
          <button type="button" className="km-contact-btn" onClick={ecrire}>Envoyer un message</button>
          <label className="km-contact-ville">
            <span>Choisir ma ville</span>
            <select value="" onChange={(e) => navigate(lien(e.target.value))}>
              <option value="" disabled>Sélectionner une ville</option>
              {NOMS.map(([cle, nom]) => <option key={cle} value={nom}>{nom}</option>)}
            </select>
          </label>
        </div>

        <svg className="km-carte" viewBox="-45 0 415 480" role="group" aria-label="Carte du Cameroun : choisissez votre ville">
          <path className="km-carte-ombre" d={CONTOUR} transform="translate(7 7)" />
          <path className="km-carte-pays" d={CONTOUR} />
          {NOMS.map(([cle, nom]) => {
            const x = px(VILLES[cle].lng), y = py(VILLES[cle].lat)
            return (
              <Link key={cle} to={lien(nom)} className={`km-carte-ville${GRANDES.includes(cle) ? ' grande' : ''}`} aria-label={nom}>
                <circle className="zone" cx={x} cy={y} r="11" />
                <circle className="point" cx={x} cy={y} r={GRANDES.includes(cle) ? 9 : 5.5} />
                {/* Douala : nom posé côté mer ; Bafoussam : à droite (Bamenda et Dschang sont juste au-dessus et à gauche) */}
                {cle === 'douala' ? <text x={x - 8} y={y + 32} textAnchor="end">{nom}</text>
                  : cle === 'bafoussam' ? <text x={x + 15} y={y + 6} textAnchor="start">{nom}</text>
                  : <text x={x} y={y - 15} textAnchor="middle">{nom}</text>}
              </Link>
            )
          })}
        </svg>
      </div>
    </section>
  )
}
