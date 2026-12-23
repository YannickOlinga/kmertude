import { useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { VILLES } from '../lib/geocode'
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

// Même projection pour le contour et les villes : 40 unités par degré, longitudes resserrées à 7° N
const px = (lng: number) => (lng - 8.2) * 40 * Math.cos((7 * Math.PI) / 180)
const py = (lat: number) => (13.3 - lat) * 40
// Contour : Natural Earth 1:50m (domaine public)
const CONTOUR = 'M14.1 341.8L15.3 338.7L17.5 334.9L20.4 330.1L23.8 324.1L26.1 313.4L27.7 306.8L29.1 300.7L31.7 295.3L34.1 291.6L41.3 284.6L46.6 279.2L49.3 277.1L51.3 275.3L54.6 273.2L58 270.7L60.6 266L62.7 261.6L64.3 260.7L66.4 259.8L73 255.1L77.1 252.1L78.1 253.7L78.9 255.5L79.6 256.4L83.1 256.9L87.9 256.9L90.6 256.4L92 254.8L93.6 250.5L94.4 249.7L95.6 249.5L100.7 252.5L105 256.7L109.3 261L111.4 262.4L112.4 264.1L114.3 271.8L115.4 273.7L117.3 274.5L120.6 274L124 272.6L127.2 270.7L130.2 268.1L132.2 265.8L133 264.1L133.5 257.8L134.2 256.4L137.3 253.9L142.5 249.8L145.3 247.3L145 246.5L143.3 243.9L141.6 241.1L143.3 238.2L145 236L151.5 228.4L151.5 226L151.9 222.9L157 214.3L160 202.9L160.2 200.7L163.2 195.2L166.9 188.2L174 187.1L176.8 185.3L179.9 182.2L181.9 179.3L182.9 176.5L183.6 171.2L184.9 165.2L185.6 159.8L187.8 154.9L191.3 152.5L197.5 150.4L198.5 149.4L199.3 146.2L200.1 139.4L200.2 135.3L200.5 133.6L201.3 130.5L207.1 125.1L209.5 116.7L211.8 107.8L218.4 97.1L225.9 86.4L229.5 83.5L232.5 82.2L235.9 82.1L238.4 81.2L246.5 76L249.9 74.2L252.5 72.3L253.1 70.7L253.4 68.3L252.5 62.8L253.9 58.8L254.8 52.6L255.2 47.6L254.8 46L253.5 43.6L253.4 43.1L250.9 40.1L246.8 38.3L241.1 37.8L238.1 36.7L237.7 34.1L237.4 32.6L237.1 31L236.7 27.5L232.8 8.9L239.9 8.9L248.7 11.1L250.8 12.8L251.9 19.2L254.9 22.8L260.5 25.8L264 31.9L265.2 41.2L268.2 46.8L269 47.7L272.4 55.7L273.2 58.2L273.4 63L273.1 66.3L274.8 70.3L272.2 77.3L271.4 81.5L271.1 87.4L272.7 98L275.2 106L278 112.6L281 117.7L285.8 123.3L291.1 128.5L296 131.7L291.4 133.6L282.7 133.8L277.7 132.8L275.2 132.7L272.8 133.4L263.5 134.4L253.9 133.9L245.2 132.6L239.9 132.8L235.8 136L232.5 140.6L229.4 144.4L230.5 148.5L232.8 150.7L237.4 155.7L241.4 160.6L243.5 163.9L251.5 171L259.4 177.3L261 178.5L263.1 179.6L264.4 180.1L268.7 183.7L274.5 189.7L280 199.1L283.8 208.7L287.5 217.9L289.2 219.5L291.8 220.5L292.1 222.5L292 225.4L291.1 227.8L289 231L285 237.7L279.7 241.4L278.2 243.7L277.4 246.6L276.2 249.4L273.4 255.6L271.4 260.6L269.2 262.2L264.5 269.8L261.2 277.3L260.7 279.4L259.7 280.8L258.1 282L252.5 284.4L250.7 285.5L249.1 286.9L247.8 288.5L247.4 290.5L248.7 293.2L250.2 295.3L251.8 295.5L253.2 295.4L254.1 296.6L254.8 297.4L254.8 312.2L253.4 314.4L253.5 315.4L252.8 318L252.7 320.8L253.1 321.9L254.2 322.8L255.7 324.8L256.5 329.3L258.4 345.4L259.2 347.9L260.8 349.7L265.8 353.1L270.8 357.7L272.5 360.6L273.4 365.5L275.4 369.2L275.4 370.5L274.5 371L272.7 371.1L271.4 371.4L272.4 374.1L275.1 378.9L279.5 383.9L284.2 389.3L288.1 393.7L293 398.9L296.8 402.8L300.7 406.9L303.7 407.9L305.8 408.2L306.8 409L308 410.9L310 413L312.3 415.7L313 418.4L312 421.1L313 424.9L313 425.2L313.7 426.7L313.4 428L314 433.1L315.1 437.5L317 441.2L317 441.5L316.7 443.8L314.3 445.3L312.8 447.7L312.4 451.1L313.1 455.2L315 460.2L315.1 463L314.4 463.4L313.3 464.3L312 465L308.7 461.6L305 459.3L299.4 455.4L293.8 454L286.5 453.7L283.4 454.2L281.2 452.7L278.1 451L276.4 450.6L274 451.9L272.2 452L270.2 451.4L266.1 451.5L265.7 449.2L265 448.8L260.5 449L259.2 447.1L258.5 447.3L256.8 446.7L253.2 444.1L249.5 445.8L241.7 445.6L231.6 445.7L221.2 445.7L211.8 445.6L202.2 445.5L201.3 443L199.3 441.8L195.8 441.6L185.3 442.1L177.3 441.7L174.8 441.4L171.9 440.7L165.2 440.2L156.9 440.6L155 440.5L148.5 440.6L133.3 439.9L125 440L125.2 441.6L124.6 442.7L124.2 445.3L115 445.3L102.9 445.3L91.4 445.3L83.7 445.3L70.7 445.3L66.3 443.4L65 442.3L64.7 441L64.6 440.1L63.6 439.8L64.4 430.5L66.1 422.6L66.9 415.3L69.4 408.9L68.1 402.4L66.6 399.6L58.4 390.5L62.1 387.1L57.3 387.5L56.3 384.1L53.8 380.1L55.3 379.4L56.7 377.2L61.1 377.9L61 376.8L57.1 373.4L57.6 371.6L59.1 369.8L58.3 368.9L55.6 370.9L53.6 370.9L52.1 369.6L51 369.3L51.7 372L50.1 374.3L48.7 375.1L46.1 375L44.1 374.4L43.6 373.1L41.7 372.1L36.3 370.4L31.8 368.3L30.8 362.7L29.1 360.4L28.3 357.7L27.8 354.6L28.5 349.8L27.4 349.1L26.1 348.9L24.1 349.1L22.3 348.8L20.1 346.2L18.3 345.2L19.4 350L18.1 351.4L14.8 350.9L13.5 349.1L13.3 347.8L14.7 341.9L14.1 341.8Z'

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
