import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, NavLink } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import Footer from '../../components/Footer'
import { useLang } from '../../lib/i18n'
import { LEGAL_DOCS, LEGAL_UPDATED, TELEPHONE } from './legalContent'
import './LegalPage.css'

const UI = {
  fr: {
    eyebrow: 'Informations légales', updated: 'Dernière mise à jour :', toc: 'Sommaire', docs: 'Documents',
    print: 'Imprimer', back: '← Retour à l’accueil', ask: 'Une question sur ce document ?',
    askText: 'Notre équipe vous répond du lundi au samedi, de 8 h à 19 h.', top: 'Haut de page',
  },
  en: {
    eyebrow: 'Legal information', updated: 'Last updated:', toc: 'Contents', docs: 'Documents',
    print: 'Print', back: '← Back to home', ask: 'A question about this document?',
    askText: 'Our team answers Monday to Saturday, 8am to 7pm.', top: 'Back to top',
  },
}

// Section visible à l'écran : surlignée dans le sommaire
function useSectionActive(ids: string[]) {
  const [active, setActive] = useState(ids[0] ?? '')
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => Boolean(e))
    if (!els.length || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver((entries) => {
      const visibles = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      if (visibles[0]) setActive(visibles[0].target.id)
    }, { rootMargin: '-150px 0px -55% 0px' })
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [ids])
  return active
}

export default function LegalPage({ slug }: { slug: string }) {
  const [lang] = useLang()
  const docs = LEGAL_DOCS[lang]
  const doc = docs.find((d) => d.slug === slug)
  const t = UI[lang]
  const cle = doc?.sections.map((s) => s.id).join('|') ?? ''
  const ids = useMemo(() => (cle ? cle.split('|') : []), [cle])
  const active = useSectionActive(ids)

  useEffect(() => { window.scrollTo({ top: 0 }) }, [slug])
  useEffect(() => { if (doc) document.title = `${doc.title} · Kmertude` }, [doc])

  if (!doc) return <Navigate to="/" replace />

  return (
    <>
      <Navbar />
      {/* Contenu rédigé dans chaque langue : pas de traduction automatique ici */}
      <main className="lg-page" translate="no">
        <header className="lg-hero">
          <div className="lg-hero-in">
            <span className="lg-eyebrow">{t.eyebrow}</span>
            <h1>{doc.title}</h1>
            <p className="lg-intro">{doc.intro}</p>
            <div className="lg-meta">
              <span>{t.updated} {LEGAL_UPDATED[lang]}</span>
              <button type="button" className="lg-print" onClick={() => window.print()}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9V2h12v7" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v8H6z" /></svg>
                {t.print}
              </button>
            </div>
          </div>
        </header>

        <div className="lg-wrap">
          <aside className="lg-side">
            <nav className="lg-docs" aria-label={t.docs}>
              {docs.map((d) => <NavLink key={d.slug} to={`/${d.slug}`}>{d.short}</NavLink>)}
            </nav>
            <nav className="lg-toc" aria-label={t.toc}>
              <p>{t.toc}</p>
              <ol>
                {doc.sections.map((s) => (
                  <li key={s.id}><a href={`#${s.id}`} className={active === s.id ? 'on' : ''} aria-current={active === s.id ? 'true' : undefined}>{s.h.replace(/^\d+\.\s*/, '')}</a></li>
                ))}
              </ol>
            </nav>
          </aside>

          <article className="lg-doc">
            {doc.sections.map((s) => (
              <section key={s.id} id={s.id}>
                <h2>{s.h}</h2>
                {s.body}
              </section>
            ))}

            <aside className="lg-ask">
              <div>
                <b>{t.ask}</b>
                <span>{t.askText}</span>
              </div>
              <a href="tel:+237622244994" className="lg-ask-tel">{TELEPHONE}</a>
            </aside>

            <p className="lg-back"><Link to="/">{t.back}</Link></p>
          </article>
        </div>
      </main>
      <Footer />
    </>
  )
}
