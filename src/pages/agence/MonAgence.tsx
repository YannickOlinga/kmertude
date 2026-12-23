import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import Footer from '../../components/Footer'
import BackToTop from '../../components/BackToTop'
import Reveal from '../../components/Reveal'
import CarteAgences from '../../components/CarteAgences'
import { AGENCES, HORAIRES, REGIONS, TELEPHONE, TEL_HREF, lienAgence, lienDemande, trouverAgence } from '../../lib/agences'
import '../../components/LevelPage.css'
import './agence.css'

// « Mon agence » : trouver l'équipe Skillway de sa ville (recherche, carte, villes par région)
export default function MonAgence() {
  const navigate = useNavigate()
  const [saisie, setSaisie] = useState('')
  const [absente, setAbsente] = useState('')

  const chercher = (e: FormEvent) => {
    e.preventDefault()
    const ville = saisie.trim()
    if (!ville) return
    const agence = trouverAgence(ville)
    if (agence) navigate(lienAgence(agence.slug))
    else setAbsente(ville)
  }

  return (
    <>
      <Navbar />
      <main className="lv-page ag-page">
        <section className="ag-hero">
          <div className="lv-wrap">
            <nav className="lv-breadcrumb" aria-label="Fil d'Ariane">
              <Link to="/">Accueil</Link>
              <span aria-hidden="true">›</span>
              <span aria-current="page">Mon agence</span>
            </nav>
            <div className="ag-hero-grid">
              <div className="ag-hero-text">
                <span className="ag-etiquette">Mon agence</span>
                <h1>Skillway près de chez vous</h1>
                <p>
                  Dans {AGENCES.length} villes du Cameroun, nos conseillers vous présentent un enseignant vérifié
                  qui habite à proximité. Indiquez votre ville pour voir ce que nous proposons sur place.
                </p>
                <form className="ag-recherche" onSubmit={chercher} role="search">
                  <label htmlFor="ag-ville" className="ag-sr">Votre ville</label>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
                  </svg>
                  <input
                    id="ag-ville" list="ag-villes" placeholder="Votre ville, ex. Douala" autoComplete="address-level2"
                    value={saisie} onChange={(e) => { setSaisie(e.target.value); setAbsente('') }}
                  />
                  <datalist id="ag-villes">{AGENCES.map((a) => <option key={a.slug} value={a.nom} />)}</datalist>
                  <button type="submit">Trouver</button>
                </form>
                {absente && (
                  <div className="ag-absente" role="status">
                    <p>
                      Nous n’avons pas encore d’équipe dédiée à <b>{absente}</b>. Nos cours en ligne sont accessibles
                      partout au Cameroun, et un conseiller peut chercher un enseignant près de chez vous.
                    </p>
                    <Link className="lv-btn lv-btn-dark" to={lienDemande(absente)}>Faire ma demande</Link>
                  </div>
                )}
              </div>
              <div className="ag-hero-carte">
                <CarteAgences />
                <p className="ag-carte-aide">Touchez une ville sur la carte</p>
              </div>
            </div>
          </div>
        </section>

        <Reveal>
          <section className="ag-regions" aria-labelledby="ag-regions-titre">
            <div className="lv-wrap">
              <h2 id="ag-regions-titre" className="km-ecrit">Nos villes, région par région</h2>
              <ul className="ag-regions-grille">
                {REGIONS.map((r) => (
                  <li key={r.nom} className="ag-region">
                    <h3>{r.nom}</h3>
                    <ul>
                      {r.villes.map((v) => (
                        <li key={v.slug}>
                          <Link to={lienAgence(v.slug)}>
                            {v.nom}
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section className="ag-joindre" aria-labelledby="ag-joindre-titre">
            <div className="lv-wrap"><div className="ag-joindre-boite">
              <div>
                <h2 id="ag-joindre-titre">Votre ville n’est pas dans la liste ?</h2>
                <p>Parlez directement à un conseiller : il vous dira si un enseignant peut se déplacer chez vous, ou vous proposera des cours en ligne.</p>
              </div>
              <div className="ag-joindre-actions">
                <a className="ag-btn-rose" href={TEL_HREF}>{TELEPHONE}</a>
                <small>{HORAIRES}</small>
                <Link className="ag-lien-clair" to="/demande">Me faire rappeler</Link>
              </div>
            </div></div>
          </section>
        </Reveal>
      </main>
      <Footer />
      <BackToTop />
    </>
  )
}
