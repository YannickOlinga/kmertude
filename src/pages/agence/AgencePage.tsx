import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import Footer from '../../components/Footer'
import BackToTop from '../../components/BackToTop'
import Reveal from '../../components/Reveal'
import CarteAgences from '../../components/CarteAgences'
import ChiffresSection from '../../components/ChiffresSection'
import PageIntrouvable from '../PageIntrouvable'
import { asset } from '../../lib/asset'
import { AGENCES, HORAIRES, PHOTOS, REGIONS, TELEPHONE, TEL_HREF, lienAgence, lienDemande, ouvertMaintenant } from '../../lib/agences'
import '../../components/LevelPage.css'
import './agence.css'

type Onglet = 'rappel' | 'message' | 'appel'
const ONGLETS: [Onglet, string][] = [['rappel', 'Je me fais rappeler'], ['message', 'J’écris un message'], ['appel', 'J’appelle']]

// Page d'une ville : contact, offres disponibles sur place, autres villes de la région
export default function AgencePage() {
  const { ville = '' } = useParams()
  const agence = AGENCES.find((a) => a.slug === ville)
  const [onglet, setOnglet] = useState<Onglet>('rappel')
  if (!agence) return <PageIntrouvable />

  const ouvert = ouvertMaintenant()
  const photo = PHOTOS[agence.slug]
  const voisines = REGIONS.find((r) => r.nom === agence.region)?.villes.filter((v) => v.slug !== agence.slug) ?? []
  const autres = AGENCES.filter((a) => a.region !== agence.region && a.slug !== agence.slug).slice(0, 6 - voisines.length)
  const ecrire = () => { window.dispatchEvent(new CustomEvent('km:assistant', { cancelable: true })) }

  const OFFRES = [
    { titre: 'Cours particuliers à domicile', texte: `Un enseignant vérifié qui habite à ${agence.nom} ou à proximité vient chez vous, aux horaires qui vous conviennent.`, lien: `${lienDemande(agence.nom)}&offer=individual`, action: 'Faire ma demande', ton: 'vert' },
    { titre: 'Cours en ligne', texte: 'Les mêmes enseignants, en visio, pour les emplois du temps chargés ou les matières plus rares.', lien: `${lienDemande(agence.nom)}&offer=online`, action: 'Choisir le cours en ligne', ton: 'soleil' },
    { titre: 'Stages en petits groupes', texte: 'Quelques élèves du même niveau, pendant l’année, les vacances ou avant les examens officiels.', lien: '/stages', action: 'Voir les stages', ton: 'rose' },
  ]

  return (
    <>
      <Navbar />
      <main className="lv-page ag-page">
        <section className="ag-hero">
          <div className="lv-wrap">
            <nav className="lv-breadcrumb" aria-label="Fil d'Ariane">
              <Link to="/">Accueil</Link>
              <span aria-hidden="true">›</span>
              <Link to="/mon-agence">Mon agence</Link>
              <span aria-hidden="true">›</span>
              <span aria-current="page">{agence.nom}</span>
            </nav>
            <div className="ag-hero-grid">
              <div className="ag-hero-text">
                <span className="ag-etiquette">Région {agence.region}</span>
                <h1>Skillway à {agence.nom}</h1>
                <p>
                  Cours particuliers à domicile et en ligne à {agence.nom}, du primaire aux adultes.
                  Un conseiller étudie votre besoin et vous présente un enseignant vérifié proche de chez vous.
                </p>

                <div className="ag-fiche">
                  <div className="ag-fiche-ligne">
                    <span className="ag-fiche-icone" aria-hidden="true">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
                    </span>
                    <div>
                      <small>Familles et enseignants</small>
                      <a href={TEL_HREF}>{TELEPHONE}</a>
                    </div>
                  </div>
                  <div className="ag-fiche-ligne">
                    <span className="ag-fiche-icone" aria-hidden="true">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                    </span>
                    <div>
                      <small>Conseillers joignables</small>
                      <b>{HORAIRES}</b>
                      <span className={`ag-statut${ouvert ? ' ouvert' : ''}`}>{ouvert ? 'Joignables maintenant' : 'Fermé pour le moment : laissez-nous vos coordonnées'}</span>
                    </div>
                  </div>
                  <Link className="ag-changer" to="/mon-agence">Changer de ville</Link>
                </div>
              </div>
              <figure className="ag-photo">
                {photo && (
                  <img
                    src={asset(`/img/villes/${agence.slug}-1280.webp`)}
                    srcSet={`${asset(`/img/villes/${agence.slug}-640.webp`)} 640w, ${asset(`/img/villes/${agence.slug}-1280.webp`)} 1280w`}
                    sizes="(max-width: 900px) 100vw, 46vw" alt={photo.alt} fetchPriority="high"
                  />
                )}
                <div className="ag-photo-carte"><CarteAgences active={agence.slug} /></div>
                {photo && (
                  <figcaption>
                    Photo : <a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.auteur}</a>, {photo.licence}
                  </figcaption>
                )}
              </figure>
            </div>
          </div>
        </section>

        <Reveal>
          <section className="ag-offres" aria-labelledby="ag-offres-titre">
            <div className="lv-wrap">
              <h2 id="ag-offres-titre" className="km-ecrit">Nos cours à {agence.nom}</h2>
              <ul className="ag-offres-grille">
                {OFFRES.map((o) => (
                  <li key={o.titre} className={`ag-offre ag-offre--${o.ton}`}>
                    <h3>{o.titre}</h3>
                    <p>{o.texte}</p>
                    <Link to={o.lien}>{o.action} <span aria-hidden="true">→</span></Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section className="ag-contact" aria-labelledby="ag-contact-titre">
            <div className="lv-wrap">
              <h2 id="ag-contact-titre" className="km-ecrit">Contacter l’équipe</h2>
              <div className="ag-onglets" role="tablist" aria-label="Moyen de contact">
                {ONGLETS.map(([id, label]) => (
                  <button
                    key={id} type="button" role="tab" id={`ag-tab-${id}`} aria-controls="ag-panneau"
                    aria-selected={onglet === id} className={onglet === id ? 'actif' : ''} onClick={() => setOnglet(id)}
                  >{label}</button>
                ))}
              </div>
              <div className="ag-panneau" id="ag-panneau" role="tabpanel" aria-labelledby={`ag-tab-${onglet}`}>
                {onglet === 'rappel' && (
                  <>
                    <p>Décrivez votre besoin en deux minutes : un conseiller vous rappelle au créneau de votre choix, sans engagement. Le bilan est gratuit.</p>
                    <Link className="lv-btn lv-btn-dark" to={lienDemande(agence.nom)}>Être rappelé</Link>
                  </>
                )}
                {onglet === 'message' && (
                  <>
                    <p>Posez votre question à notre assistant : il répond tout de suite, et transmet à un conseiller si besoin.</p>
                    <button type="button" className="lv-btn lv-btn-dark" onClick={ecrire}>Écrire un message</button>
                  </>
                )}
                {onglet === 'appel' && (
                  <>
                    <p>Un conseiller vous répond {HORAIRES.charAt(0).toLowerCase() + HORAIRES.slice(1)}.</p>
                    <a className="ag-btn-rose" href={TEL_HREF}>{TELEPHONE}</a>
                  </>
                )}
              </div>
            </div>
          </section>
        </Reveal>

        <Reveal><ChiffresSection /></Reveal>

        <Reveal>
          <section className="ag-voisines" aria-labelledby="ag-voisines-titre">
            <div className="lv-wrap">
              <h2 id="ag-voisines-titre">Skillway dans d’autres villes</h2>
              <ul className="ag-puces">
                {[...voisines, ...autres].map((v) => (
                  <li key={v.slug}><Link to={lienAgence(v.slug)}>{v.nom}</Link></li>
                ))}
                <li><Link to="/mon-agence" className="toutes">Toutes les villes</Link></li>
              </ul>
            </div>
          </section>
        </Reveal>
      </main>
      <Footer />
      <BackToTop />
    </>
  )
}
