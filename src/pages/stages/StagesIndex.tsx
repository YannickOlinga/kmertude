import { Link, useNavigate } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import Footer from '../../components/Footer'
import BackToTop from '../../components/BackToTop'
import Reveal from '../../components/Reveal'
import Motif from '../../components/Motif'
import { img } from '../../lib/asset'
import { lienStage, RUBRIQUES, STAGES, type Rubrique } from '../../lib/stages'
import '../../components/LevelPage.css'
import './stages.css'

const ACCROCHES: Record<Rubrique, string> = {
  scolaires: 'Pendant l’année, en petit groupe du même niveau.',
  vacances: 'Profiter des congés pour consolider et prendre de l’avance.',
  examens: 'Réviser et s’entraîner sur les épreuves officielles.',
}

// Vue d'ensemble des stages en petits groupes
export default function StagesIndex() {
  const navigate = useNavigate()
  const contact = () => navigate('/demande?profile=parent&offer=group')
  return (
    <>
      <Navbar />
      <main className="lv-page">
        <section className="lv-hero">
          <div className="lv-wrap">
            <nav className="lv-breadcrumb" aria-label="Fil d'Ariane">
              <Link to="/">Accueil</Link>
              <span aria-hidden="true">›</span>
              <span aria-current="page">Stages</span>
            </nav>
            <div className="lv-hero-grid">
              <div className="lv-hero-text">
                <span className="lv-eyebrow">Stages en petits groupes</span>
                <h1>Progresser ensemble, à son rythme</h1>
                <p>Des groupes réduits d’élèves du même niveau, encadrés par un enseignant vérifié : pendant l’année, pendant les vacances ou avant les examens officiels.</p>
                <div className="lv-actions">
                  <button type="button" className="lv-btn lv-btn-dark" onClick={contact}>Je contacte un conseiller</button>
                </div>
              </div>
              <div className="lv-hero-media">
                <img {...img('/g.jpg')} alt="" fetchPriority="high" />
                <span className="lv-hand-tag">Petits groupes</span>
              </div>
            </div>
          </div>
        </section>

        {(Object.keys(RUBRIQUES) as Rubrique[]).map((r) => (
          <Reveal key={r}>
            <section className="st-rub" aria-labelledby={`st-${r}`}>
              <div className="lv-wrap">
                <h2 id={`st-${r}`} className="lv-title">{RUBRIQUES[r]}</h2>
                <p className="st-rub-lead">{ACCROCHES[r]}</p>
                <div className="st-grid">
                  {STAGES.filter((s) => s.rubrique === r).map((s) => (
                    <Link key={s.slug} to={lienStage(s.slug)} className="st-card">
                      <img {...img(s.hero.image, '(max-width: 640px) 100vw, 25vw')} alt="" loading="lazy" decoding="async" />
                      <span className="st-card-body">
                        <small>{s.hero.tag}</small>
                        <b>{s.label}</b>
                        <span>{s.resume}</span>
                        <em>Découvrir →</em>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          </Reveal>
        ))}

        {/* Bandeau d'aide : texte à gauche, motif de la charte à droite (jamais sous le texte) */}
        <section className="st-cta-wrap">
          <div className="lv-wrap">
            <div className="st-cta">
              <div className="st-cta-text">
                <h2>Vous hésitez entre plusieurs stages ?</h2>
                <p>Un conseiller pédagogique regarde le niveau de l’élève et ses objectifs, puis vous propose le groupe qui lui convient.</p>
                <button type="button" className="lv-btn lv-btn-yellow" onClick={contact}>Parler à un conseiller</button>
              </div>
              <div className="st-cta-motif"><Motif cols={4} rows={3} graine={23} /></div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <BackToTop />
    </>
  )
}
